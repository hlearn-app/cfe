// The 3 sections of the 2026 CFE Exam and their chapters,
// taken from the 2026 CFE Exam Review Course Workbook table of contents.

export type SectionId = 'FSFC' | 'FILI' | 'FPD';

export interface Chapter {
  id: string;
  title: string;
  section: SectionId;
  /** Printed page in the Workbook where the chapter starts */
  wbPage: number;
}

export interface Section {
  id: SectionId;
  title: string;
  /** Real exam: number of questions and minutes */
  examQuestions: number;
  examMinutes: number;
  /** Mini exam: number of questions (timer is proportional) */
  miniQuestions: number;
}

export const PASS_MARK = 0.75;

export const SECTIONS: Section[] = [
  { id: 'FSFC', title: 'Fraud Schemes & Financial Crimes', examQuestions: 120, examMinutes: 150, miniQuestions: 30 },
  { id: 'FILI', title: 'Fraud Investigations & Legal Issues', examQuestions: 120, examMinutes: 150, miniQuestions: 30 },
  { id: 'FPD', title: 'Fraud Prevention & Deterrence', examQuestions: 70, examMinutes: 90, miniQuestions: 18 },
];

const c = (section: SectionId, id: string, title: string, wbPage: number): Chapter => ({ id, title, section, wbPage });

export const CHAPTERS: Chapter[] = [
  // Fraud Investigations and Legal Issues
  c('FILI', 'planning-examination', 'Planning and Conducting a Fraud Examination', 1),
  c('FILI', 'legal-issues-investigations', 'Legal Issues in Conducting Investigations', 6),
  c('FILI', 'law-related-to-fraud', 'The Law Related to Fraud', 12),
  c('FILI', 'principles-of-evidence', 'Basic Principles of Evidence', 23),
  c('FILI', 'collecting-evidence', 'Collecting Evidence', 29),
  c('FILI', 'sources-of-information', 'Sources of Information', 37),
  c('FILI', 'data-analysis', 'Data Analysis and Reporting Tools', 47),
  c('FILI', 'tracing-assets', 'Tracing Assets', 57),
  c('FILI', 'interview-theory', 'Interview Theory and Application', 65),
  c('FILI', 'covert-operations', 'Covert Operations', 79),
  c('FILI', 'report-writing', 'Report Writing', 81),
  c('FILI', 'legal-system', 'Overview of the Legal System', 86),
  c('FILI', 'criminal-prosecutions', 'Criminal Prosecutions', 90),
  c('FILI', 'non-criminal-actions', 'Non-Criminal Actions', 97),
  c('FILI', 'testifying', 'Testifying', 105),
  // Fraud Schemes and Financial Crimes
  c('FSFC', 'accounting-concepts', 'Accounting Concepts', 115),
  c('FSFC', 'financial-statement-fraud', 'Financial Statement Fraud', 126),
  c('FSFC', 'am-inventory', 'Asset Misappropriation: Inventory and Other Assets', 132),
  c('FSFC', 'am-cash-receipts', 'Asset Misappropriation: Cash Receipts', 137),
  c('FSFC', 'am-disbursements', 'Asset Misappropriation: Fraudulent Disbursements', 141),
  c('FSFC', 'corruption', 'Corruption', 155),
  c('FSFC', 'theft-of-data', 'Theft of Data and Intellectual Property', 162),
  c('FSFC', 'cyberfraud', 'Cyberfraud', 167),
  c('FSFC', 'identity-theft', 'Identity Theft', 175),
  c('FSFC', 'consumer-fraud', 'Consumer Fraud and Scams', 178),
  c('FSFC', 'securities-fraud', 'Securities Fraud', 182),
  c('FSFC', 'financial-institution-fraud', 'Financial Institution Fraud', 191),
  c('FSFC', 'money-laundering', 'Money Laundering', 196),
  c('FSFC', 'payment-fraud', 'Payment Fraud', 204),
  c('FSFC', 'bankruptcy-fraud', 'Bankruptcy Fraud', 210),
  c('FSFC', 'insurance-fraud', 'Insurance Fraud', 214),
  c('FSFC', 'health-care-fraud', 'Health Care Fraud', 221),
  c('FSFC', 'tax-fraud', 'Tax Fraud', 226),
  c('FSFC', 'public-sector-fraud', 'Government and Public Sector Fraud', 230),
  c('FSFC', 'procurement-fraud', 'Procurement Fraud', 234),
  // Fraud Prevention and Deterrence
  c('FPD', 'understanding-financial-crime', 'Understanding Financial Crime', 247),
  c('FPD', 'ethics', 'Ethics for Fraud Examiners', 254),
  c('FPD', 'corporate-governance', 'Corporate Governance', 263),
  c('FPD', 'management-responsibilities', "Management's Fraud-Related Responsibilities", 269),
  c('FPD', 'auditor-responsibilities', "Auditors' Fraud-Related Responsibilities", 277),
  c('FPD', 'prevention-programs', 'Fraud Prevention Programs', 288),
  c('FPD', 'risk-assessment', 'Fraud Risk Assessment', 300),
  c('FPD', 'risk-management', 'Fraud Risk Management', 311),
];

export const sectionById = (id: string) => SECTIONS.find((s) => s.id === id);
export const chapterById = (id: string) => CHAPTERS.find((ch) => ch.id === id);
export const chaptersOf = (section: SectionId) => CHAPTERS.filter((ch) => ch.section === section);
