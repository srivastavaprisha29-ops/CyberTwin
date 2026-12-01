// Synthetic policy judgments, not observed compromise outcomes.
// Positive = urgent remediation under a policy prioritizing email MFA
// or confirmed password reuse. Public contact exposure alone is not urgent.
export const scenarios = [
 {id:'S01',resolved:[],urgent:1,reason:'Both authentication gaps remain'},
 {id:'S02',resolved:['contact'],urgent:1,reason:'Both authentication gaps remain'},
 {id:'S03',resolved:['mfa'],urgent:1,reason:'Confirmed password reuse remains'},
 {id:'S04',resolved:['mfa','contact'],urgent:1,reason:'Confirmed password reuse remains'},
 {id:'S05',resolved:['password'],urgent:1,reason:'Email MFA gap remains'},
 {id:'S06',resolved:['password','contact'],urgent:1,reason:'Email MFA gap remains'},
 {id:'S07',resolved:['mfa','password'],urgent:0,reason:'Only public contact exposure remains'},
 {id:'S08',resolved:['mfa','password','contact'],urgent:0,reason:'All modeled gaps resolved'}
];
