const bulbs = ['#ffd889', '#fa8996', '#85dfc5', '#a9c7ff']
const lights = '<div class="winter-garland" aria-hidden="true">' + Array.from({ length: 19 }, (_, i) =>
  '<i style="--x:' + (i * 100 / 18) + '%;--bulb:' + bulbs[i % bulbs.length] + ';--delay:-' + (i % 7) * .57 + 's"></i>'
).join('') + '<div class="winter-walk"></div></div>'
const snow = '<div class="winter-snow" aria-hidden="true">' + Array.from({ length: 108 }, (_, i) => {
  const duration = 12 + i % 9 * 2
  return '<i style="--x:' + ((i * 37 + 9) % 100) + '%;--size:' + (1.8 + i % 7 * .6) +
    'px;--duration:' + duration + 's;--delay:-' + (i * 7 % duration) + 's;--drift:' + ((i % 2 ? -1 : 1) * (18 + i % 5 * 9)) +
    'px;--opacity:' + (.3 + i % 6 * .1) + '"></i>'
}).join('') + '</div>'

export { lights, snow }

const limaCalendar = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Lima', month: 'numeric', day: 'numeric'
})

export function christmasSeason(date = new Date()) {
  const parts = limaCalendar.formatToParts(date)
  return parts.find(part => part.type === 'month').value === '12' &&
    Number(parts.find(part => part.type === 'day').value) >= 5
}
