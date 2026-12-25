// Test helper: reads the office files from disk the way the build does.
import fs from 'node:fs';const J=f=>JSON.parse(fs.readFileSync(new URL('../offices/'+f,import.meta.url),'utf8'));
export const items=J('items.json'),journeys=J('journeys.json');
export const office=id=>J(id+'.json');
export const offices=()=>Object.fromEntries(Object.keys(journeys.issues).map(id=>[id,office(id)]));
export const FIVE=['social_security_card','ssn_known','pay_stub','bank_statement','utility_bill'];
export const journeysAll=[['GA','GA'],['GA','IL'],['IL','GA'],['IL','IL']].flatMap(([born,live])=>['id','birth'].map(want=>({born,live,want})));
