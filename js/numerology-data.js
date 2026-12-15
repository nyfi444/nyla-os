/* ── Numerology: what each number means (moved out of nyla-os.html, Dec 15 2026) ──
   NUM_INFO[n] = { name, theme, desc, ... } for 1 to 9, 11 and 22. Read by the
   Numerology and Matrix pages in nyla-os.html when they draw. Data only: loads
   before the main script and touches no app globals. */
const NUM_INFO = {
  1:{name:'The Pioneer',theme:'New beginnings & leadership',desc:'A year of planting seeds and stepping boldly into uncharted territory. Your independence and vision lead the way.'},
  2:{name:'The Diplomat',theme:'Partnership & balance',desc:'Relationships deepen and collaboration brings gifts. Patience is your superpower this cycle.'},
  3:{name:'The Creator',theme:'Creativity & expression',desc:'Your voice wants to be heard. Joy, self-expression, and social connection are your guiding stars.'},
  4:{name:'The Builder',theme:'Foundation & hard work',desc:'What you build now lasts. Discipline and structure create the stability you seek.'},
  5:{name:'The Adventurer',theme:'Change & freedom',desc:'Embrace the unexpected — it\'s leading you somewhere beautiful. Adaptability is your gift.'},
  6:{name:'The Nurturer',theme:'Home & responsibility',desc:'Love, service, and harmony in relationships. Creating beauty and nurturing others brings deep fulfillment.'},
  7:{name:'The Seeker',theme:'Introspection & wisdom',desc:'Solitude is sacred. Deep inner work, spiritual growth, and wisdom come through stillness.'},
  8:{name:'The Manifestor',theme:'Power & abundance',desc:'This is your year to claim what you deserve. Material success, ambition, and personal power are activated.'},
  9:{name:'The Humanitarian',theme:'Completion & release',desc:'Let go of what no longer serves. Compassion, wisdom, and completing cycles define this energy.'},
  11:{name:'The Illuminator',theme:'Master intuition',desc:'Your intuition is at peak power. Spiritual insights, inspiration, and heightened sensitivity guide you.'},
  22:{name:'The Master Builder',theme:'Master manifestation',desc:'You have the power to build something that transforms lives. Dream big — then build it.'},
};
