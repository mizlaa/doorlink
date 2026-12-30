import type { LegalDocument } from '../types'

export const safety: LegalDocument = {
  id: 'safety',
  summary:
    'Doors, gates and shutters are heavy and can crush, trap or fall. If something seems wrong, stop using it, keep people clear and call a professional. In an emergency call 000.',
  sections: [
    {
      id: 'stop',
      heading: 'Stop using it if',
      body: [
        {
          list: [
            'it falls, jams, moves unevenly, comes off its track or makes a new loud noise',
            'a spring, cable, hinge, roller, stop or panel is broken or loose',
            'it doesn’t stop or reverse when it should',
            'the motor smells, smokes, sparks or gives a shock',
            'a vehicle has hit it.',
          ],
        },
        'Keep children and pets away. Turn off the power if you can do it safely. Don’t open a faulty door or gate by hand if it could fall.',
      ],
    },
    {
      id: 'springs',
      heading: 'Don’t adjust springs or cables',
      body: [
        'Garage door springs and cables are under very high tension and can kill or badly injure you. Leave them to a trained technician. Doorlink’s spring calculator is for people who already know how to do this work, and its result must be checked against the manufacturer’s information.',
      ],
    },
    {
      id: 'electrical',
      heading: 'Electrical work',
      body: [
        'Wiring, new power points and motors wired into the house must be done by a licensed electrician. Don’t do it yourself. Ask for the electrical certificate your state requires.',
        'Plugging a motor into an existing power point is different, but the point must be in good condition and suitable for where it is.',
      ],
    },
    {
      id: 'remote',
      heading: 'The remote on your screen',
      body: [
        'The remote in the Doorlink designer only moves the picture on your screen. It is a simulation. It is not connected to any door, gate, shutter or motor and can’t open, close or stop one. Speeds, sensors and other settings are examples.',
        'Never use it to test real equipment or in an emergency.',
      ],
    },
    {
      id: 'daily',
      heading: 'Using a motorised product',
      body: [
        {
          list: [
            'Watch it until it stops. Only use the remote when you can see that the way is clear.',
            'Don’t let children play with remotes or wall buttons, or near a moving door or gate.',
            'Know how to use the manual release before you need it. A gate or door can move or fall when released.',
            'Check the sensors and reversing feature as the manual describes. Never block or bypass them.',
            'Have it serviced as the manufacturer recommends.',
          ],
        },
      ],
    },
    {
      id: 'button-batteries',
      heading: 'Button batteries',
      body: [
        'Some remotes use button batteries. If swallowed or pushed into the nose or ear, one can cause severe burns or death in a short time.',
        {
          list: [
            'Keep new and used batteries, and remotes that don’t close securely, away from children.',
            'If you think a child has swallowed or inserted one, call the Poisons Information Centre on 13 11 26 straight away. Call 000 if they have trouble breathing or are bleeding.',
            'Don’t let them eat or drink, and don’t make them vomit.',
          ],
        },
        'Remotes and spare batteries sold in Australia must meet mandatory safety and warning rules.',
      ],
      solicitor: ['Confirm this first aid wording against the current ACCC and Poisons Information Centre advice before launch.'],
    },
    {
      id: 'recalls',
      heading: 'Recalls and incidents',
      body: [
        'Check productsafety.gov.au for recalls. If a recalled product is yours, follow the notice even if it seems to work.',
        'If a product or job from Doorlink hurts someone or nearly does, get help first, then tell the business and us. Suppliers must report some deaths, serious injuries and illnesses within two days.',
      ],
      solicitor: ['Is Doorlink itself a supplier with a duty to report under the mandatory reporting rules, and who will receive reports within two days?'],
    },
    {
      id: 'approvals',
      heading: 'Rules and approvals',
      body: [
        'Pool fences, fire doors, wind and bushfire areas, boundary fences and heritage homes can have extra rules. Ask your business, council or certifier before you order. Doorlink’s rules pages are a starting point, not approval.',
      ],
    },
  ],
}
