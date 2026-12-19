import type { Language } from '../../i18n/translations'
import { coupRoleEmblems } from './assets'
import { coupRulesText, coupText } from './i18n'
import type { CoupRole, CoupTurnAction } from './pieces'
import './actions.css'

const rows: readonly { role?: CoupRole; action?: CoupTurnAction; blocks?: CoupTurnAction }[] = [
  { action: 'income' },
  { action: 'foreign-aid' },
  { action: 'coup' },
  { role: 'duke', action: 'tax', blocks: 'foreign-aid' },
  { role: 'assassin', action: 'assassinate' },
  { role: 'ambassador', action: 'exchange', blocks: 'steal' },
  { role: 'captain', action: 'steal', blocks: 'steal' },
  { role: 'contessa', blocks: 'assassinate' },
]

export function CoupReferenceCard({ language }: { language: Language }) {
  const text = coupText[language]
  const rules = coupRulesText[language]
  const empty = <><span aria-hidden="true" className="text-muted">—</span><span className="sr-only">{rules.none}</span></>

  return (
    <div className="mx-auto w-full max-w-4xl rounded-xl border border-line bg-surface p-1.5 shadow-sm sm:p-3">
      <table className="w-full table-fixed border-collapse text-left text-xs leading-snug text-ink [overflow-wrap:anywhere] sm:text-sm
        [&_td]:border [&_td]:border-line [&_td]:px-1.5 [&_td]:py-2 [&_th]:border [&_th]:border-line [&_th]:px-1.5 [&_th]:py-2
        sm:[&_td]:px-3 sm:[&_th]:px-3">
        <caption className="p-2 pb-3 text-center">
          <strong className="block text-lg">{rules.reference}</strong>
          <span className="text-muted">{rules.chooseOne}</span>
        </caption>
        <colgroup>
          <col className="w-[22%]" /><col className="w-[20%]" /><col className="w-[34%]" /><col className="w-[24%]" />
        </colgroup>
        <thead className="bg-raised">
          <tr>{rules.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr>
        </thead>
        <tbody className="bg-paper">
          {rows.map(({ role, action, blocks }) => (
            <tr key={action ?? role}>
              <td data-role={role} className={role ? 'coup-reference-role bg-(--coup-action-accent) text-white' : undefined}>
                {role ? (
                  <span className="flex flex-wrap items-center gap-1.5 sm:flex-nowrap">
                    <img src={coupRoleEmblems[role]} alt="" width={22} height={22}
                      className="coup-action-emblem size-5 shrink-0 rounded-sm object-contain p-0.5 sm:size-6" />
                    <span className="font-semibold">{text.roles[role]}</span>
                  </span>
                ) : empty}
              </td>
              <th scope="row">{action ? text.actions[action] : empty}</th>
              <td>{action ? rules.effects[action] : empty}</td>
              <td>{blocks ? rules.blocksAction(text.actions[blocks]) : empty}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
