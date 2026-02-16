import { createPropertiesStorage } from "./storage";
import {
  getFormLimits,
  saveFormLimits,
  setChoiceLimit,
  processSubmission,
  getRemainingSpots,
} from "./limits";

function onOpen() {
  FormApp.getUi()
    .createMenu("Choice Limiter")
    .addItem("Configure Limits", "showSidebar")
    .addToUi();
}

function showSidebar() {
  const html =
    HtmlService.createHtmlOutputFromFile("sidebar").setTitle("Choice Limiter");
  FormApp.getUi().showSidebar(html);
}

function onFormSubmit(e: { response: GoogleAppsScript.Forms.FormResponse }) {
  const storage = createPropertiesStorage();
  const form = FormApp.getActiveForm();
  const formId = form.getId();
  const itemResponses = e.response.getItemResponses();

  const selections = itemResponses.map((ir) => ({
    itemId: ir.getItem().getId(),
    choiceValue: String(ir.getResponse()),
  }));

  processSubmission(storage, formId, selections);
}

// API functions called from sidebar via google.script.run
function getFormConfig() {
  const storage = createPropertiesStorage();
  const form = FormApp.getActiveForm();
  const formId = form.getId();
  const items = form.getItems();

  const formItems = items
    .filter((item) => {
      const type = item.getType().name();
      return (
        type === "MULTIPLE_CHOICE" || type === "CHECKBOX" || type === "LIST"
      );
    })
    .map((item) => {
      const type = item.getType().name();
      let choices: string[] = [];
      if (type === "MULTIPLE_CHOICE") {
        choices = item
          .asMultipleChoiceItem()
          .getChoices()
          .map((c) => c.getValue());
      } else if (type === "CHECKBOX") {
        choices = item
          .asCheckboxItem()
          .getChoices()
          .map((c) => c.getValue());
      } else if (type === "LIST") {
        choices = item
          .asListItem()
          .getChoices()
          .map((c) => c.getValue());
      }
      return { id: item.getId(), title: item.getTitle(), type, choices };
    });

  const limits = getFormLimits(storage, formId);
  const remaining = getRemainingSpots(storage, formId);

  return { formId, items: formItems, limits, remaining };
}

function setLimit(itemId: number, choiceValue: string, limit: number) {
  const storage = createPropertiesStorage();
  const form = FormApp.getActiveForm();
  setChoiceLimit(storage, form.getId(), itemId, choiceValue, limit);
}

function removeLimit(itemId: number, choiceValue: string) {
  const storage = createPropertiesStorage();
  const form = FormApp.getActiveForm();
  const formId = form.getId();
  const formLimits = getFormLimits(storage, formId);
  formLimits.limits = formLimits.limits.filter(
    (l) => !(l.itemId === itemId && l.choiceValue === choiceValue),
  );
  saveFormLimits(storage, formLimits);
}

// Expose to Apps Script global scope
globalThis.onOpen = onOpen;
globalThis.showSidebar = showSidebar;
globalThis.onFormSubmit = onFormSubmit;
globalThis.getFormConfig = getFormConfig;
globalThis.setLimit = setLimit;
globalThis.removeLimit = removeLimit;
