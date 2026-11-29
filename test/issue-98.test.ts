import { Relator, Serializer } from "../src";

describe("Issue 98 - nested relationship recursion performance issues", () => {
  class Parent {
    constructor(
      public id: string,
      public children: Child[],
    ) {}
  }

  class Child {
    constructor(
      public id: string,
      public name: string,
      public nestedChildren: NestedChild[],
      public nestedChildren2: NestedChild2[],
    ) {}
  }

  class NestedChild {
    constructor(
      public id: string,
      public label: string,
    ) {}
  }

  class NestedChild2 {
    constructor(
      public id: string,
      public label: string,
    ) {}
  }

  const randomId = (max: number) => {
    return Math.ceil(Math.random() * max).toFixed(0);
  };

  const makeParent = (): Parent => {
    return new Parent(
      randomId(1000),
      Array.from({ length: 1000 }, (__, _i) => makeChild()),
    );
  };

  const makeChild = (): Child => {
    return new Child(
      randomId(10),
      Math.random().toString(),
      Array.from({ length: 500 }, (__, _i) => makeNestedChild()),
      Array.from({ length: 500 }, (__, _i) => makeNestedChild2()),
    );
  };

  const makeNestedChild = (): NestedChild => {
    return new NestedChild(randomId(10), Math.random().toString());
  };
  const makeNestedChild2 = (): NestedChild2 => {
    return new NestedChild2(randomId(10), Math.random().toString());
  };

  it("should serialise a massively nested object", async () => {
    const object = makeParent();

    const NestedChildSerializer = new Serializer<NestedChild>("NestedChild");
    const NestedChild2Serializer = new Serializer<NestedChild2>("NestedChild2");
    const ChildSerializer = new Serializer<Child>("Child", {
      relators: {
        nestedChildren: new Relator<Child, NestedChild>(
          (child) => Promise.resolve(child.nestedChildren),
          NestedChildSerializer,
          { relatedName: "nestedChildren" },
        ),
        nestedChildren2: new Relator<Child, NestedChild2>(
          (child) => Promise.resolve(child.nestedChildren2),
          NestedChild2Serializer,
          { relatedName: "nestedChildren2" },
        ),
      },
    });
    const ParentSerializer = new Serializer<Parent>("Parent", {
      relators: [
        new Relator<Parent, Child>((parent) => Promise.resolve(parent.children), ChildSerializer, {
          relatedName: "children",
        }),
      ],
    });

    const serializedDepth = await ParentSerializer.serialize(object, {
      include: 2,
    });
    expect(serializedDepth.included).toHaveLength(30);

    const serializedInclude = await ParentSerializer.serialize(object, {
      include: ["children.nestedChildren", "children.nestedChildren2"],
    });
    expect(serializedInclude.included).toHaveLength(30);
  });
});
