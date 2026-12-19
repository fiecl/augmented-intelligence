export interface CsvImportRequest {
  categoryId: number;
  csv: string;
}

export interface CsvImportResult {
  rowsRead: number;
  questionsCreated: number;
  errors: string[];
}
