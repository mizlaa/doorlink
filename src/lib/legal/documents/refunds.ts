import type { LegalDocument } from '../types'

export const refunds: LegalDocument = {
  id: 'refunds',
  summary:
    'If goods or work have a problem, you have rights under the Australian Consumer Law. They apply whatever a quote, warranty or terms page says.',
  sections: [
    {
      id: 'your-rights',
      heading: 'Your rights',
      body: [
        'Goods must be safe, work as they should, match their description and be fit for what you told the seller you needed. Services must be done with care and skill, be fit for the purpose you agreed and be done in a reasonable time if no date was set.',
        'These consumer guarantees cover goods and services costing up to $100,000. They also cover dearer things normally bought for a home. They can cover businesses that buy too.',
      ],
    },
    {
      id: 'major-minor',
      heading: 'Major and minor problems',
      body: [
        {
          list: [
            'A major problem: for goods, you can choose a refund or a replacement, or keep them and be paid for the drop in value. For services, you can cancel and get a refund for the part you did not get as promised, or keep the contract and be paid for the drop in value.',
            'A minor problem: the business can choose how to fix it, but must do so in a reasonable time. If it doesn’t, you can have it fixed elsewhere and ask it to pay reasonable costs, or cancel and ask for a refund.',
            'You may also claim for other loss that was reasonably foreseeable.',
          ],
        },
        'A problem is major if you would not have bought it had you known, if it is unsafe, if it is very different from what was described, or if it can’t easily be made fit for its purpose.',
      ],
      solicitor: ['Check this summary against sections 54 to 64A and 259 to 270 of the Australian Consumer Law.'],
    },
    {
      id: 'what-to-do',
      heading: 'What to do',
      body: [
        {
          list: [
            '1. If it could hurt someone, stop using it and keep people away.',
            '2. Tell the business what is wrong. Photos help. Use the job’s messages so there is a record.',
            '3. If that doesn’t work, open the job and choose “Report a problem”. We look at both sides and tell you the outcome.',
            '4. You can contact your state’s consumer agency, building regulator or tribunal at any time. You don’t have to use our process first.',
          ],
        },
      ],
    },
    {
      id: 'refunds-through-doorlink',
      heading: 'Refunds through Doorlink',
      body: [
        'If you paid online, a refund goes back through Stripe to the card you used. Your bank may take several days to show it. If the business cancels, you get back everything you paid online.',
        'When we decide a problem should end in a refund, Doorlink’s tools return the full amount you paid online and close the job. If a part refund or a repair is fairer, the business arranges it with you.',
        'If you paid the business directly, it must pay you back directly. We can help you talk to it, but we don’t hold that money.',
        'Our decision does not stop you from asking a court or tribunal to decide.',
      ],
      solicitor: [
        'Payments go straight to the business’s Stripe account. If that account cannot cover a refund, who carries the loss, and does Doorlink have any responsibility to the customer?',
        'Is an external dispute process or a published complaints timeframe required?',
      ],
    },
    {
      id: 'change-of-mind',
      heading: 'Changing your mind',
      body: [
        'The law does not give you a refund just because you change your mind, unless a cooling-off period applies. A business can offer one. See Cancelling in the Buying and booking terms.',
      ],
    },
    {
      id: 'our-services',
      heading: 'Things you buy from Doorlink',
      body: [
        'The same rights apply to what we sell, such as a business plan or the compliance pack. If one of them has a problem, contact us through Support.',
      ],
    },
  ],
}
