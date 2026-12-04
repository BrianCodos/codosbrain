export const healthFields={eps:'EPS',epsPhone:'Teléfono de la EPS',clinic:'IPS o centro médico',clinicPhone:'Teléfono del centro médico',address:'Dirección de residencia',phone:'Teléfono personal',emergencyName:'Contacto de emergencia',emergencyRelationship:'Parentesco o relación',emergencyPhone:'Teléfono de emergencia',emergencyAddress:'Dirección del contacto',bloodType:'Tipo de sangre',allergies:'Alergias',medications:'Medicamentos actuales',conditions:'Condiciones médicas',notes:'Notas médicas'} as const;
export type HealthField=keyof typeof healthFields;
export type HealthProfile=Record<HealthField,string>&{version:number;updatedAt:string};
export const bloodTypes=['','A+','A-','B+','B-','AB+','AB-','O+','O-'] as const;
export const emptyHealthProfile=():HealthProfile=>({...Object.fromEntries(Object.keys(healthFields).map(key=>[key,''])) as Record<HealthField,string>,version:0,updatedAt:''});
