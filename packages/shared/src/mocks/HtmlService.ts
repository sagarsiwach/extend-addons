export function createMockHtmlService() {
  return {
    createHtmlOutputFromFile: (filename: string) => ({
      setTitle: (title: string) => ({
        setWidth: (width: number) => ({
          getContent: () => `<html>${filename}</html>`,
        }),
      }),
    }),
    createHtmlOutput: (html: string) => ({
      setTitle: (title: string) => ({
        setWidth: (width: number) => ({ getContent: () => html }),
      }),
    }),
  };
}
