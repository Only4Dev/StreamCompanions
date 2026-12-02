const effects = {
  redirect: ["Redirige al usuario parte del daño recibido por los aliados cercanos","Redirects nearby teammates’ damage to the caster","pct"],
  taunt: ["Atrae a los rivales cercanos que amenazan a un compañero vulnerable. Puede redirigir un ataque individual en preparación si el usuario está a su alcance. Afecta a jefes","Draws nearby opponents threatening a vulnerable teammate. Can redirect a single-target windup if the caster is in range. Affects bosses"],
  reduce: ["Reduce el daño recibido","Reduces incoming damage","pct"],
  wall: ["Crea un muro contra proyectiles. Resistencia en PS máximos del usuario","Creates a projectile-blocking wall with HP based on caster max HP","pct"],
  shield: ["Absorbe daño hasta una fracción de los PS máximos","Absorbs damage up to a fraction of max HP","pct"],
  endure: ["Evita un golpe letal y deja al objetivo con 1 PS","Prevents one lethal hit and leaves the target at 1 HP"],
  areaReduce: ["Reduce el daño de ataques de área","Reduces damage from area attacks","pct"],
  brace: ["Protege contra desplazamientos e interrupciones de impacto","Protects against displacement and impact interruptions"],
  heal: ["Recupera una fracción de los PS máximos","Restores a fraction of max HP","pct"],
  healOverTime: ["Recupera PS máximos de cada objetivo por segundo","Restores each target’s max HP each second","pct"],
  statDrop: ['Debilitamiento acumulable', 'Stacking stat drop'],
  physicalDebuff: ["Reduce el Ataque físico","Reduces physical Attack","signed"],
  healZone: ["Crea una zona que recupera PS máximos por segundo","Creates a zone that restores max HP each second","pct"],
  cleanse: ["Elimina estados y confusión","Clears statuses and confusion"],
  restorePp: ["Restaura PP de un ataque ofensivo agotado","Restores PP to a depleted offensive move","raw"],
  outgoing: ["Aumenta el daño del aliado con mayor estadística ofensiva","Increases damage for the teammate with the highest offensive stat","pct"],
  movement: ["Aumenta la velocidad de movimiento","Increases movement speed","pct"],
  attack: ["Modifica el Ataque físico","Changes physical Attack","signed"],
  specialAttack: ["Modifica el Ataque Especial","Changes Special Attack","signed"],
  defense: ["Modifica la Defensa física","Changes physical Defense","signed"],
  specialDefense: ["Modifica la Defensa Especial","Changes Special Defense","signed"],
  tempo: ["Modifica la recarga de ataques ofensivos iniciados durante el efecto","Changes cooldowns for offensive moves started during the effect","signed"],
  critical: ["Aumenta la probabilidad de crítico en puntos porcentuales","Increases critical hit chance by percentage points","pct"],
  aura: ["Aumenta el daño infligido y reduce el recibido","Increases outgoing damage and reduces incoming damage","pct"],
  defenses: ["Aumenta ambas defensas","Increases both defenses","pct"],
  mute: ["Interrumpe la preparación de movimientos de apoyo o guardia y bloquea su uso mientras dure el efecto. Los jefes son inmunes","Interrupts support or guard windups and blocks those moves for the duration. Bosses are immune"],
  antiHeal: ["Reduce la curación recibida","Reduces incoming healing","pct"],
  root: ["Impide desplazarse. Permite atacar al alcance actual","Prevents movement while allowing attacks in range"],
  antiHealZone: ["Crea una zona que reduce la curación recibida por rivales","Creates a zone that reduces enemy healing","pct"],
  accuracy: ["Aumenta la probabilidad de fallar ataques normales","Increases the miss chance of standard attacks","pct"],
  seal: ["Interrumpe o bloquea temporalmente un solo movimiento del rival","Interrupts or temporarily disables one opposing move"],
  dragonRally: ['Aumenta un nivel de Ataque de los compañeros, hasta +5', 'Raises teammates’ Attack by one stage, up to +5'],
  guardianswap: ['Intercambia posiciones con el tanque cuando el usuario está en peligro', 'Swaps positions with the tank when the caster is in danger'],
  swap: ["Intercambia posiciones con un aliado en peligro","Swaps positions with a teammate in danger"],
  rescue: ["Acerca un aliado en peligro al usuario","Pulls an endangered teammate toward the caster"],
  mark: ["El equipo del usuario prioriza al rival marcado y le hace más daño","The caster’s team prioritizes the marked opponent and deals more damage","pct"],
  grip: ['Atrae a un rival hacia el usuario', 'Pulls an enemy toward the user', 'px'],
  pull: ["Atrae a rivales cercanos hasta la distancia indicada","Pulls nearby opponents up to the indicated distance","raw"],
  safeZone: ["Crea una zona de protección que reduce el daño recibido","Creates a protection zone that reduces incoming damage","pct"],
  breakShield: ["Elimina los escudos activos del rival","Removes the opponent’s active shields"],
  dispel: ["Elimina mejoras activas y niveles positivos de los rivales en el área","Removes active buffs and positive stages from opponents in the area"],
  link: ["Comparte parte de la curación efectiva del usuario con el aliado","Shares a portion of the caster’s effective healing with a teammate","pct"]
}
export const tacticalTags = {
  damage: ['Daño', 'Damage'], heal: ['Curación', 'Healing'], shield: ['Protección', 'Protection'],
  tank: ['Tanque', 'Tank'], buff: ['Mejora', 'Buff'], debuff: ['Debilitamiento', 'Debuff'],
  crowdControl: ['Control', 'Crowd control'], cleanse: ['Limpieza', 'Cleanse'], revive: ['Resurrección', 'Revive'],
  antiHeal: ['Anticuración', 'Anti-heal'], reposition: ['Reposicionamiento', 'Reposition'],
  damageRedirect: ['Redirección', 'Redirection'], ppRestore: ['Restauración de PP', 'PP restoration'],
  dispel: ['Disipación', 'Dispel']
}
export const acquisitionLabels = {
  normal: ['Natural', 'Natural'], firma: ['Característico', 'Signature'], tm: ['TM', 'TM'],
  tmAncestral: ['TM ancestral', 'Ancestral TM'], jefe: ['Jefe', 'Boss'],
  definitivo: ['Definitivo', 'Ultimate'], sistema: ['Sistema', 'System'], sinAsignar: ['Sin asignar', 'Unassigned']
}
export function describeTactic(move, en = false) {
  const l = (es, english) => en ? english : es
  const { target, effect, amount, cost, clearDrops, radius } = move.tactical
  const [es, english, unit] = effects[effect]
  const pct = value => new Intl.NumberFormat(en ? 'en' : 'es', { style: 'percent' }).format(value)
  const targets = {
    self: l('Usuario o zona a su alrededor', 'Caster or surrounding zone'),
    ally: l('Un compañero del mismo viewer', 'One teammate owned by the same viewer'),
    team: l('Equipo del mismo viewer dentro del alcance', 'Same viewer’s team within range'),
    enemy: l('Un rival', 'One opponent'),
    enemies: l('Rivales dentro del alcance', 'Opponents within range')
  }
  const magnitude = unit === 'raw' ? amount : unit === 'px' ? amount + ' px' : unit ? (unit === 'signed' && amount > 0 ? '+' : '') + pct(amount) : ''
  const details = [l(es, english) + (magnitude === '' ? '.' : ' · ' + magnitude), targets[target]]
  if (move.tactical.root) details.push(l('Enraíza al rival después de atraerlo.', 'Roots the target after pulling it in.'))
  if (effect === 'statDrop') {
    const statNames = {
      attack: l('Ataque', 'Attack'), defense: l('Defensa', 'Defense'), speed: l('Velocidad', 'Speed'),
      specialAttack: l('Ataque Especial', 'Special Attack'), specialDefense: l('Defensa Especial', 'Special Defense')
    }
    details.push(Object.entries(move.tactical.stages).map(([stat, value]) => statNames[stat] + ' ' + value).join(' / '))
    details.push(l('Cada nivel reduce la estadística un 10%, hasta 5 niveles. Dura hasta el final del combate o hasta ser limpiado.',
      'Each stage reduces the stat by 10%, up to 5 stages. Lasts until the end of battle or until cleared.'))
  }
  if (move.name === 'Mofa') details.push(l('Interrumpe la preparación de movimientos de apoyo en rivales normales.',
    'Interrupts support windups on regular opponents.'))
  if (cost) details.push(l('Coste en PS máximos del usuario', 'Cost in caster max HP') + ' · ' + pct(cost))
  if (radius) details.push(l('Radio', 'Radius') + ' · ' + radius)
  if (clearDrops) details.push(l('Elimina reducciones de estadísticas', 'Clears stat reductions'))
  if (effect === 'cleanse' && move.duration) details.push(l('Otorga inmunidad temporal a estados', 'Grants temporary status immunity'))
  return details
}
