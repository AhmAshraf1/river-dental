export type LegalBlock =
  | { text: string; clause?: string }
  | { heading: string }
  | { list: string[] };

export interface LegalSection {
  number: number;
  title: string;
  blocks: LegalBlock[];
}

export interface LegalDocument {
  title: string;
  effective: string;
  updated: string;
  sections: LegalSection[];
  /** Company details shown at the end of the document. */
  company: string[];
}
