export interface LocalRecord { __localVersion?: number }
export interface User extends LocalRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
}

export interface Child extends LocalRecord {
  id?: string;
  name: string;
  photoUrl?: string;
  parentIds: string[];
  // Profile fields
  age?: number;
  weight?: string; height?: string; clothingSize?: string; shoeSize?: string;
  birthDate?: string; // YYYY-MM-DD
  birthPlace?: string;
  bloodType?: string;
  socialSecurity?: string;
  documentType?: string;
  documentNumber?: string;
  schoolName?: string;
  schoolGrade?: string;
  studentCode?: string;
}

export interface DayAssignment extends LocalRecord {
  date: string; // YYYY-MM-DD
  assignedTo?: string; // uid
  notes?: string;
}

export interface Appointment extends LocalRecord {
  id?: string;
  title: string;
  description?: string;
  date: string; // YYYY-MM-DD
  time?: string;
  location?: string;
  responsibleId: string;
  doctorNotes?: string;
  photoUrls?: string[];
  icon?: string; // Icon name from selection
  createdAt?: string;
}

export interface Agreement extends LocalRecord {
  id?: string;
  title: string;
  content: string;
  proposedBy: string;
  status: 'pending' | 'accepted';
  acceptedBy?: string[];
  acceptedAt?: string;
  deletionRequestedBy?: string[];
  annexes?: { text: string; addedBy: string; addedAt: string }[];
  createdAt?: string;
}

export interface ChildDocument extends LocalRecord {
  id?: string;
  title: string;
  description?: string;
  url: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface Reminder extends LocalRecord {
  id?: string;
  title: string;
  description?: string;
  dueDate: string; // YYYY-MM-DD
  time?: string;
  comments?: string;
  responsibleParentId?: string;
  status: 'pending' | 'completed';
  photoUrl?: string;
  createdAt?: string;
  createdBy?: string;
}

export type MealType = 'desayuno' | 'almuerzo' | 'cena' | 'snack';

export interface Meal extends LocalRecord {
  id?: string;
  date: string; // YYYY-MM-DD
  type: MealType;
  description: string;
  recipeId?: string;
  photoUrl?: string;
  createdBy: string;
  createdAt: string;
}

export interface Recipe extends LocalRecord {
  id?: string;
  title: string;
  description: string;
  ingredients: string[];
  instructions: string;
  type: MealType;
  photoUrl?: string;
  createdBy: string;
  createdAt: string;
}

export interface Medication extends LocalRecord {
  id?: string;
  name: string;
  frequency: string; // cada cuanto
  endDate: string; // hasta cuando (YYYY-MM-DD)
  recommendations?: string;
  createdAt: string;
  createdBy: string;
}

export interface MedicalExam extends LocalRecord {
  id?: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string;
  clinic?: string;
  notes?: string;
  files?: { url: string; name: string; type: string }[];
  status: 'pending' | 'completed';
  appointmentId?: string;
  appointmentTitle?: string;
  createdBy: string;
  createdAt: string;
}

export interface Contact extends LocalRecord {
  id?: string;
  name: string;
  phones?: string[];
  emails?: string[];
  notes?: string;
  role?: string;
  photoUrl?: string;
  createdAt?: string;
  createdBy?: string;
  // Legacy single-value fields (backward compat)
  phone?: string;
  email?: string;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: any;
}

