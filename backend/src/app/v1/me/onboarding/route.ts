import {api} from '@/server/route';import {requireUser} from '@/server/session';import {body,ok} from '@/server/http';import {onboarding,updateOnboarding,OnboardingInput} from '@/server/onboarding';
export const GET=api(async req=>ok(await onboarding(await requireUser(req))));
export const POST=api(async req=>ok(await updateOnboarding(req,await requireUser(req),await body(req,OnboardingInput))));
