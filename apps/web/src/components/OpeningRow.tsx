import type { OpeningView } from '../api';
import { SUBJECT_LABELS } from '../../../api/src/shared/subjects';
import { KIND_LABELS, LEVEL_LABELS, daysLabel, daysLeft, formatMoney, placeOf, shortDate } from '../format';

interface OpeningRowProps {
  opening: OpeningView;
  isNew?: boolean;
  compact?: boolean;
}

// uma linha do caderno: prazo na margem, local em destaque, órgão e cargo embaixo
export function OpeningRow({ opening, isNew = false, compact = false }: OpeningRowProps) {

  const days = daysLeft(opening.registrationEnd);
  const urgent = days !== null && days >= 0 && days <= 3;
  const place = placeOf(opening);
  const salary = opening.maxSalary !== null ? `até ${formatMoney(opening.maxSalary)}` : null;
  const vacancies =
    opening.vacancies !== null ? `${opening.vacancies.toLocaleString('pt-BR')} ${opening.vacancies === 1 ? 'vaga' : 'vagas'}` : null;

  return (
    <li className={`opening${days !== null && days < 0 ? ' is-closed' : ''}${compact ? ' is-compact' : ''}`}>
      <div className={`deadline${urgent ? ' is-urgent' : ''}`}>
        {opening.registrationEnd && days !== null ? (
          <>
            <strong>{shortDate(opening.registrationEnd)}</strong>
            <span>{daysLabel(days)}</span>
          </>
        ) : (
          <span>sem prazo</span>
        )}
      </div>

      <div className="opening-main">
        <p className={`place${place.unknown ? ' is-unknown' : ''}`}>
          {isNew && <mark>novo</mark>}
          {place.text}
        </p>
        <a className="organization" href={opening.url} target="_blank" rel="noreferrer">
          {opening.organization}
        </a>
        <p className="position">{opening.position}</p>
        {!compact && (
          <p className="details">
            <span className={opening.kind === 'unknown' ? 'is-unknown' : undefined}>{KIND_LABELS[opening.kind]}</span>
            <span className={opening.level === 'unknown' ? 'is-unknown' : undefined}>{LEVEL_LABELS[opening.level]}</span>
            {opening.educationLevel && <span>Escolaridade: {opening.educationLevel}</span>}
            {opening.subjects.length > 0 ? (
              <span className="subjects">{opening.subjects.map((subject) => SUBJECT_LABELS[subject]).join(', ')}</span>
            ) : (
              <span className="is-unknown">área não identificada</span>
            )}
          </p>
        )}
      </div>

      <div className="money">
        {salary && <strong>{salary}</strong>}
        {vacancies && <span>{vacancies}</span>}
      </div>
    </li>
  );
}
