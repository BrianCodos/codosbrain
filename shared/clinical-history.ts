export interface ClinicalSource {id:string;fileId:string;name:string;mimeType:string;text:string;date:string;authorized:boolean;createdAt:string}
export const clinicalSections=['Antecedentes y diagnósticos documentados','Alergias','Medicamentos e indicaciones','Exámenes y resultados','Seguimiento','Otros hallazgos'] as const;
export interface ClinicalFinding {section:string;sourceId:string;quote:string}
export interface ClinicalSummary {items:ClinicalFinding[];createdAt:string;sourceIds:string[]}
export interface ClinicalHistory {sources:ClinicalSource[];summary:ClinicalSummary|null}
