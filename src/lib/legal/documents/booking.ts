import type { LegalDocument } from '../types'

export const booking: LegalDocument = {
  id: 'booking',
  summary:
    'How prices are worked out, when you are committed, and how paying and cancelling work. You don’t pay anything until you accept a final price.',
  sections: [
    {
      id: 'contract',
      heading: 'Who you are dealing with',
      body: [
        'You buy from the business you choose. Its name is on the quote and the job. It must do the work, honour the price you accepted and fix problems with it. We run the booking and, where it is offered, the payment page.',
        'For some work the law also requires a written building contract, a licence or insurance documents from the business. Doorlink’s booking does not replace them.',
      ],
      solicitor: [
        'At which step is the contract between customer and business formed: when the customer books, when the business confirms, or when the customer accepts the final price?',
        'Above which values must the parties also sign a compliant written contract (for example over $5,000 in NSW, $7,500 in WA, $20,000 in SA and Tas), and should Doorlink stop the booking until they have?',
      ],
    },
    {
      id: 'price',
      heading: 'What a price is based on',
      body: [
        'An instant quote is worked out from the size and options you entered, your postcode and the business’s own price list. Each quote shows what is included, GST and the total. Doorlink does not add a fee or a card surcharge to your price.',
        {
          list: [
            'Fixed price: the business stands by the total for the size and options shown.',
            'Estimate: the business confirms the final price, after a site visit if it needs one. You choose whether to accept it.',
            'Anything marked “not priced” or “not included” is not in the total. Ask before you book.',
          ],
        },
        'Prices come from information you typed in. Removing the old product, electrical work, building repairs, council approval and difficult access are only included if the quote says so.',
      ],
    },
    {
      id: 'measure',
      heading: 'Site measure',
      body: [
        'Sizes from you, a photo or the designer are a guide. Your business should measure the site before it orders anything made to size. Asking for a measure through Doorlink is free. If the business charges for anything else, it must tell you before you agree.',
      ],
    },
    {
      id: 'validity',
      heading: 'How long a quote lasts',
      body: [
        'A quote is a record of the price on the day it was made. It does not change if the business later changes its price list. You can ask to book it while the business is taking bookings on Doorlink. The business then confirms or declines, and no price is locked in until it confirms and you accept.',
      ],
      solicitor: ['Quotes in the app have no expiry date. Should one be added (for example 30 days), and what wording is needed until then?'],
    },
    {
      id: 'accepting',
      heading: 'From booking to agreed',
      body: [
        {
          list: [
            '1. You choose a quote and give your contact and site details. Nothing is charged.',
            '2. The business confirms or declines. For an estimate, it sets the final price.',
            '3. You see the final price and what is due, then accept it.',
            '4. You pay online by card, or pay the business directly, as shown on the job.',
          ],
        },
        'If you hire an installer who quoted on a job you posted, accepting that quote agrees the price straight away and closes the other quotes.',
      ],
    },
    {
      id: 'variations',
      heading: 'Changes to the work',
      body: [
        'If the site, the product or what you want changes, agree on the new work and price in writing before it is done. You don’t have to pay more than the agreed price for a change you didn’t agree to. Use the job’s messages so you both have a record.',
      ],
      solicitor: ['Do state variation rules (for example Schedule 1B of the QBCC Act) require a set form that the app does not provide?'],
    },
    {
      id: 'deposits',
      heading: 'Deposits and payment',
      body: [
        'The business decides if you pay in full or pay a deposit now and the balance when the work is finished. You see both amounts before you accept.',
        'States and territories limit deposits for some building work. A business must not ask for more than the law allows for your job. If a deposit looks too high, don’t pay it, and ask us or your state’s consumer agency.',
        'Card payments are taken by Stripe and go to the business’s own Stripe account. Doorlink does not hold your money. If you pay the business directly, get a receipt.',
      ],
      solicitor: [
        'Deposit caps differ by state and contract value (see the rules register: NSW, VIC, QLD, WA, SA, TAS, NT). The app lets a business take 10% to 100% up front and defaults to 100%. Which caps apply to doors, gates, fences and shutters, and must the app enforce them before launch?',
        'Can a payment be taken before the business gives evidence of home building insurance where a state requires it?',
      ],
    },
    {
      id: 'dates',
      heading: 'Dates and access',
      body: [
        'Installation times on a quote are the business’s usual times, not a promised date. The business agrees on a date with you. If none is agreed, the work must be done within a reasonable time.',
        'Make sure the business can reach the site safely, and tell it about pets, power, asbestos or anything else that could affect the work.',
      ],
    },
    {
      id: 'cancelling',
      heading: 'Cancelling',
      body: [
        {
          list: [
            'Before you pay online, you can cancel from the job page until work starts. If you agreed to pay the business directly, talk to it about anything it has already ordered or done for you.',
            'After you pay online, choose “Report a problem” on the job and say you want to cancel. We look at it with you and the business and decide on any refund through Doorlink.',
            'If the business cancels a job you paid for online, you get back everything you paid through Doorlink.',
          ],
        },
        'If you change your mind, the business may keep or ask for a fair amount for made-to-order items and work already done. It must be able to show what that cost. It can’t charge a penalty.',
        'You may have extra rights to cancel, such as a cooling-off period, or because the goods or work have a serious problem. Those rights always apply.',
      ],
      solicitor: [
        'When a business visits to measure and then signs the customer up, is that an unsolicited consumer agreement with a 10 business day cooling-off period, during which payment and supply are restricted? If so the booking steps need to change.',
        'Is a business’s fair cost claim after a change of mind drafted fairly, and should typical amounts be shown before booking?',
      ],
    },
    {
      id: 'finishing',
      heading: 'Finishing the job',
      body: [
        'When the business marks the work finished, you can confirm it or report a problem. If you do neither for 7 days, the job is marked complete. This is only a step in Doorlink. It does not mean you accept faulty work, and you can still report a problem and use your consumer rights later.',
        'Any balance is due when the work is finished.',
      ],
      solicitor: ['Is automatic completion after 7 days fair, and is this explanation enough?'],
    },
  ],
}
