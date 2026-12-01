// Author-generated policy fixtures, not independent labels or incident outcomes.
// urgency: urgent | routine | review (insufficient evidence).
// Recovery dependents are counts of essential accounts directly relying on this account.
const fixture=(id,split,criticality,mfa,password,dependents,urgency,reason)=>({id,split,criticality,mfa,password,dependents,urgency,reason});
export const accountScenarios=[
fixture('A01','development','essential','none','unique',0,'urgent','Essential account lacks MFA'),
fixture('A02','development','ordinary','none','unique',0,'routine','Ordinary account MFA improvement'),
fixture('A03','development','ordinary','none','unique',3,'urgent','Essential recovery dependents exposed'),
fixture('A04','development','essential','passkey','reused',0,'urgent','Confirmed password reuse on essential account'),
fixture('A05','development','ordinary','totp','reused',0,'routine','Ordinary account password hygiene'),
fixture('A06','development','essential','passkey','unique',0,'routine','No modeled urgent gap'),
fixture('A07','development','essential','unknown','unique',0,'review','MFA evidence missing'),
fixture('A08','development','ordinary','sms','unique',0,'routine','Prefer stronger MFA'),
fixture('A09','development','essential','sms','unique',0,'routine','Upgrade MFA without assuming compromise'),
fixture('A10','development','ordinary','passkey','unknown',2,'review','Recovery account password evidence missing'),
fixture('A11','development','ordinary','totp','reused',2,'urgent','Reuse on essential recovery account'),
fixture('A12','development','essential','none','unknown',0,'urgent','Known MFA gap despite missing password evidence'),
fixture('B01','challenge','essential','totp','unique',1,'routine','No modeled urgent gap'),
fixture('B02','challenge','ordinary','none','reused',0,'routine','Ordinary account hygiene gaps'),
fixture('B03','challenge','ordinary','sms','reused',4,'urgent','Reuse threatens essential recovery dependents'),
fixture('B04','challenge','essential','totp','reused',0,'urgent','Essential account reuse'),
fixture('B05','challenge','ordinary','unknown','unique',1,'review','Recovery account MFA evidence missing'),
fixture('B06','challenge','essential','passkey','unknown',0,'review','Password evidence missing'),
fixture('B07','challenge','ordinary','passkey','unique',3,'routine','Protected recovery account'),
fixture('B08','challenge','essential','none','reused',2,'urgent','Multiple confirmed essential account gaps'),
fixture('B09','challenge','ordinary','none','unknown',1,'urgent','Confirmed recovery account MFA gap'),
fixture('B10','challenge','ordinary','totp','unknown',0,'review','Password evidence missing'),
fixture('B11','challenge','ordinary','sms','unique',2,'routine','Stronger MFA recommended'),
fixture('B12','challenge','essential','unknown','reused',0,'urgent','Confirmed reuse despite unknown MFA')
];
