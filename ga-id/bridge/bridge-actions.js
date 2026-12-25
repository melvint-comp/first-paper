// Public rules only, no input, so any site may read them.
import {rulesAction} from '../desk-actions.js';
export const registerActions=a=>a.register(rulesAction({availability:'bridge',callerOrigins:['*']}));
