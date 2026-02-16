export interface MockFormItem {
  id: number;
  title: string;
  type: "MULTIPLE_CHOICE" | "CHECKBOX" | "LIST";
  choices: string[];
}

export interface MockForm {
  id: string;
  title: string;
  items: MockFormItem[];
}

export function createMockFormApp(form: MockForm) {
  const items = form.items.map((item) => ({
    getId: () => item.id,
    getTitle: () => item.title,
    getType: () => ({ name: () => item.type }),
    asMultipleChoiceItem: () => ({
      getChoices: () =>
        item.choices.map((c) => ({
          getValue: () => c,
        })),
    }),
    asCheckboxItem: () => ({
      getChoices: () =>
        item.choices.map((c) => ({
          getValue: () => c,
        })),
    }),
    asListItem: () => ({
      getChoices: () =>
        item.choices.map((c) => ({
          getValue: () => c,
        })),
    }),
  }));

  return {
    getActiveForm: () => ({
      getId: () => form.id,
      getTitle: () => form.title,
      getItems: () => items,
    }),
  };
}
