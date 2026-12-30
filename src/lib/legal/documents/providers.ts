import type { LegalDocument } from '../types'

export const providers: LegalDocument = {
  id: 'providers',
  summary:
    'For installers, suppliers and manufacturers. You run your own business, set your own prices and are responsible for your work. These terms apply along with the Terms of use.',
  sections: [
    {
      id: 'your-business',
      heading: 'Your business',
      body: [
        'You are independent. You choose the areas, products, prices and jobs you take. You are not our employee, agent or partner. You deal with your own tax, GST, super, workers and safety.',
        'We check business profiles before they can quote or take bookings. We may ask for more information or say why a profile isn’t approved.',
      ],
      solicitor: [
        'Does the arrangement create any employee-like, digital labour platform or work health and safety duties for Doorlink (including the NSW digital work systems duty once it starts)?',
      ],
    },
    {
      id: 'licences',
      heading: 'Licences and insurance',
      body: [
        'Before you quote, make sure you hold every licence, registration and insurance your state requires for that work and its value. Keep them current for the whole job, including those of anyone you send. This includes security licences and home building insurance where they apply.',
        'Only a licensed electrician may do fixed electrical work. A door or motor installer without that licence must use one.',
        'Tell us quickly if a licence or policy changes, is suspended or ends. A “Verified by Doorlink” label means an admin matched the details you gave us at that time. Don’t describe it as a guarantee, a licence or approval of your work.',
      ],
      solicitor: [
        'What minimum public liability cover should be required, and is a manual check of licence numbers enough to support the “Verified” label?',
      ],
    },
    {
      id: 'prices',
      heading: 'Prices and quotes',
      body: [
        'Instant quotes come from the price list you enter. Keep it right. Show the full price, GST treatment and anything you leave out. Mark a price as an estimate if you need to see the site.',
        'A measure visit asked for through Doorlink is free for the customer. If you accept the request, don’t charge for the visit, whether or not the job goes ahead. You can decline any request.',
        'You can decline a booking or, for an estimate, set a final price before the customer accepts. After that, any change needs the customer’s agreement.',
        'Set a deposit that is lawful for the state, the type of work and the price. The choices in Doorlink are not legal advice and some will be too high for some jobs. Don’t add a card surcharge.',
        'Give customers any written contract, insurance certificate, guide or warranty the law requires.',
      ],
    },
    {
      id: 'work',
      heading: 'Doing the work',
      body: [
        {
          list: [
            'Measure the site before ordering anything made to size.',
            'Work safely and with care and skill, and follow the manual, standards and building rules.',
            'Supply goods that are safe and match what you quoted.',
            'Show the customer how to use the product, its manual release and its safety features.',
            'Honour the consumer guarantees and your own warranty.',
            'Report deaths, serious injuries and other notifiable incidents to the right regulator on time.',
          ],
        },
        'Use customers’ details only for their quote, job, invoice, warranty and safety. Don’t send marketing unless they agreed. Keep the details secure.',
      ],
    },
    {
      id: 'plan',
      heading: 'Your plan',
      body: [
        'Trade tools need a paid plan. The price, billing period and any free trial are shown before you pay. Plans renew at the end of each period until you cancel.',
        'You can cancel from Account, then Subscription, which opens Stripe’s page. Your plan then runs to the end of the period you have paid for. We will tell you before a price rise so you can cancel first.',
        'This does not limit any right to a refund if our service has a problem.',
      ],
      solicitor: [
        'The unfair trading law starts on 1 July 2027 and covers subscriptions with consumers and small businesses. What upfront details, reminder notices and cancellation steps must be added by then?',
      ],
    },
    {
      id: 'fees',
      heading: 'Doorlink’s fee on jobs',
      body: [
        'We charge you a percentage of the price of each job booked through Doorlink. The rate is shown on your earnings and payment pages. For instant quote bookings it is worked out on the price before GST. The rate that applied when the job was agreed stays with that job.',
        'When a customer pays online, the payment goes to your Stripe account. Our fee comes out of it, and Stripe takes its own card fee from you. When a customer pays you directly, Doorlink records the fee but does not collect it from that payment.',
        'If a customer is refunded through Doorlink, we return our fee for the amount refunded. Stripe’s fees and its own terms still apply to you.',
      ],
      solicitor: [
        'Is the fee on jobs paid directly to the business actually owed, and how will it be invoiced? The app records it but has no way to collect it.',
        'An admin can set businesses that pay no fee, intended for the platform owner’s own company, and customers are not told that Doorlink takes a fee. Should customers, competing businesses or both be told, and where?',
        'Is Doorlink’s fee subject to GST, and are tax invoices needed for it?',
      ],
    },
    {
      id: 'cancel-refund',
      heading: 'Cancelling and refunds',
      body: [
        'If you cancel a job the customer paid for online, they are refunded in full from your Stripe account. If a customer reports a problem, answer promptly and fairly. We may refund the customer from your Stripe account after hearing from both of you, and will give our reasons.',
        'You can ask us to look at a decision again, and you can take a dispute to a court or tribunal.',
      ],
      solicitor: ['Does this give Doorlink a clear and fair right to refund from a provider’s connected Stripe account?'],
    },
    {
      id: 'reviews',
      heading: 'Reviews',
      body: [
        'Only a customer whose job was completed through Doorlink can review it, once per job. They can edit it later, and we keep the earlier wording. You can reply in public and report a review, but you can’t change it.',
        'We don’t remove a review because it is negative. An admin may hide one that is fake, abusive, private or unlawful, and records why. Don’t write, buy, reward or pressure anyone for reviews.',
      ],
    },
    {
      id: 'pack',
      heading: 'The compliance pack',
      body: [
        'The compliance pack is a set of templates. Fill them in for your own work, have them checked, and keep them current. Buying or issuing them does not make your business compliant.',
      ],
    },
    {
      id: 'leaving',
      heading: 'Pausing or leaving',
      body: [
        'You can stop taking work or leave at any time. Finish jobs you have agreed to, or cancel and refund them.',
        'We may pause your profile if a licence, insurance or safety problem, fraud or a serious breach puts customers at risk. Unless it is urgent, we will tell you why first and give you a fair chance to fix it.',
        'You can ask for a copy of your business records. Keep your own copies of invoices, safety records and tax documents.',
      ],
      solicitor: ['What notice, review and data export rights should small businesses have so that these terms are not unfair?'],
    },
  ],
}
