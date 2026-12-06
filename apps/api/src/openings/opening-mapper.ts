import { Opening } from '../generated/prisma/client';
import { OpeningKind, OpeningLevel, OpeningView } from '../shared/opening';
import { dateToIso } from '../shared/dates';
import { isStatewide } from '../sources/classifier';

export function toOpeningView(opening: Opening): OpeningView {

  return {
    id: opening.id,
    source: opening.source,
    url: opening.externalId,
    title: opening.title,
    organization: opening.organization,
    position: opening.position,
    state: opening.state,
    cities: Array.isArray(opening.cities) ? (opening.cities as string[]) : [],
    subjects: Array.isArray(opening.subjects) ? (opening.subjects as string[]) : [],
    statewide: isStatewide(opening.title, opening.organization),
    vacancies: opening.vacancies,
    maxSalary: opening.maxSalary === null ? null : Number(opening.maxSalary),
    educationLevel: opening.educationLevel,
    registrationText: opening.registrationText,
    registrationStart: dateToIso(opening.registrationStart),
    registrationEnd: dateToIso(opening.registrationEnd),
    kind: opening.kind as OpeningKind,
    level: opening.level as OpeningLevel,
    firstSeenAt: opening.firstSeenAt.toISOString(),
  };
}
