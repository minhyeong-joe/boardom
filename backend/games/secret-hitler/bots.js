import { secretHitlerGameView } from './game.js'

function knownParties({ private: briefing }, userId) {
  const parties = new Map([[userId, briefing.party]])
  for (const { userId: teammateId } of briefing.knownRoles) parties.set(teammateId, 'fascist')
  for (const entry of briefing.history) {
    if (entry.type === 'investigate-loyalty') parties.set(entry.targetUserId, entry.party)
  }
  return parties
}

function bestTarget(targetUserIds, score) {
  return targetUserIds.reduce((best, target) => score(target) > score(best) ? target : best)
}

function presidentShouldVeto(briefing, round) {
  const hand = briefing.history.findLast((entry) => entry.round === round && entry.type === 'policy-hand')
  const discard = briefing.history.findLast((entry) => entry.round === round && entry.type === 'policy-discard')
  if (!hand || !discard) return false
  const favorable = hand.policies.filter((party) => party === briefing.party).length
  return favorable === Number(discard.party === briefing.party)
}

export function chooseSecretHitlerBotAction(view, userId) {
  const briefing = view.private
  const decision = briefing?.decision
  if (!decision) return
  const parties = knownParties(view, userId)
  const hitlerId = briefing.role === 'hitler' ? userId : briefing.knownRoles.find(({ role }) => role === 'hitler')?.userId
  const affinity = (id) => !parties.has(id) ? 0 : parties.get(id) === briefing.party ? 1 : -1

  switch (decision.type) {
    case 'nominate': {
      if (view.policies.fascist >= 3 && decision.targetUserIds.includes(hitlerId)) {
        return { type: 'nominate', targetUserId: hitlerId }
      }
      return { type: 'nominate', targetUserId: bestTarget(decision.targetUserIds, affinity) }
    }
    case 'vote': {
      const winsElection = view.policies.fascist >= 3 && hitlerId === view.chancellorId
      const supportsGovernment = 2 * affinity(view.chancellorId) + affinity(view.presidentId) >= 0
      return { type: 'vote', vote: winsElection || supportsGovernment ? 'ja' : 'nein' }
    }
    case 'discard': {
      const policy = decision.policies.find(({ party }) => party !== briefing.party) ?? decision.policies[0]
      return { type: 'discard', policyId: policy.id }
    }
    case 'enact': {
      const policy = decision.policies.find(({ party }) => party === briefing.party)
      if (!policy && decision.canRequestVeto) return { type: 'request-veto' }
      return { type: 'enact', policyId: (policy ?? decision.policies[0]).id }
    }
    case 'respond-to-veto':
      return { type: 'respond-to-veto', accept: presidentShouldVeto(briefing, view.round) }
    case 'use-power': {
      if (decision.power === 'policy-peek') return { type: 'use-power' }
      const rank = decision.power === 'execution' ? (id) => id === hitlerId ? -10 : -affinity(id)
        : decision.power === 'investigate-loyalty' ? (id) => Number(!parties.has(id)) : affinity
      return { type: 'use-power', targetUserId: bestTarget(decision.targetUserIds, rank) }
    }
  }
}

export function nextSecretHitlerBotAction(game) {
  for (const { userId, isBot, alive } of game.seats) {
    if (!isBot || !alive) continue
    const action = chooseSecretHitlerBotAction(secretHitlerGameView(game, userId), userId)
    if (action) return { userId, action }
  }
}
