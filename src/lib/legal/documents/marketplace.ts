import type { LegalDocument } from '../types'

export const marketplace: LegalDocument = {
  id: 'marketplace',
  summary:
    'The marketplace is a noticeboard. You deal, pay and arrange pickup directly with the seller. Doorlink does not take payment for listings or hold money.',
  sections: [
    {
      id: 'how',
      heading: 'How it works',
      body: [
        'A member lists an item. If you are signed in and press “I’m interested”, you see the seller’s name and email. You then arrange the price, payment, delivery or pickup yourselves. The cart is a way to keep track of items. It does not reserve or buy them.',
      ],
    },
    {
      id: 'sellers',
      heading: 'If you are selling',
      body: [
        {
          list: [
            'Only list something you own or may sell, and describe its model, condition and faults honestly.',
            'Show the full price, including GST and any charge the buyer can’t avoid.',
            'Don’t list recalled, unsafe, stolen, fake or banned items.',
            'Check that motors carry the marks the law requires, and that remotes and batteries meet the button battery rules.',
            'Say if you are a business. A business seller must honour the consumer guarantees.',
            'Remove the listing when it sells.',
          ],
        },
        'When someone is interested they see your name and account email.',
      ],
      solicitor: [
        'Must business and private sellers be labelled differently on each listing? The app shows the seller’s name but does not ask which they are.',
        'What must Doorlink do about unsafe listings, given recent ACCC action against online marketplaces over button batteries?',
      ],
    },
    {
      id: 'buyers',
      heading: 'If you are buying',
      body: [
        'Check the model, voltage, frequency and condition before you pay. Matching information on Doorlink is a guide only. Look at the item, get a receipt and be careful about paying someone you don’t know in advance.',
        'Used springs, safety sensors and motors can be dangerous. Ask a professional before fitting one.',
      ],
    },
    {
      id: 'rights',
      heading: 'Your rights',
      body: [
        'If you buy from a business, the consumer guarantees apply. When you buy from a private person, fewer guarantees apply, but they must still have the right to sell it and must not mislead you.',
        'We are not the seller. We are responsible for our own service, and we will act on reports about listings.',
      ],
    },
    {
      id: 'reports',
      heading: 'Report a listing',
      body: ['Tell us through Support if an item is unsafe, misleading or stolen. If you think a crime has happened, contact the police.'],
    },
  ],
}
