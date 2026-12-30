import type { LegalDocument } from '../types'

export const terms: LegalDocument = {
  id: 'terms',
  summary:
    'Doorlink helps you design doors, gates, fences and shutters, find manuals and parts, and get prices from local businesses. The businesses do the work and are responsible for it.',
  sections: [
    {
      id: 'who-we-are',
      heading: 'Who we are',
      body: ['Doorlink is run by the business below. “We” and “us” mean that business.', { operator: true }],
      solicitor: [
        'Which legal entity operates Doorlink, and do its trading name, ABN and address match the ASIC and ABN registers?',
        'The owner may also run a door business that takes work through Doorlink. How should that relationship be disclosed to customers and competing businesses?',
      ],
    },
    {
      id: 'what-doorlink-does',
      heading: 'What Doorlink does',
      body: [
        'With Doorlink you can:',
        {
          list: [
            'design a product and see it in 3D',
            'compare prices worked out from businesses’ own price lists',
            'ask for a site measure or post a job',
            'book a business, follow the job and leave a review',
            'find manuals and product details',
            'list parts for sale or contact someone who is selling them.',
          ],
        },
        'When you book, your contract for the goods and work is with the business you chose. We provide the service that connects you. We are responsible for our own service and for what we say on Doorlink.',
      ],
      solicitor: [
        'Does the app’s flow (Doorlink shows prices, takes the booking, takes a fee and decides disputes) support treating Doorlink as an introducer only, or could it be a supplier, agent or linked party for the work?',
        'Does arranging or advertising residential building work for a fee require Doorlink itself to hold a contractor licence in any state, for example under the Home Building Act 1989 (NSW) or the QBCC Act 1991 (Qld)?',
      ],
    },
    {
      id: 'your-account',
      heading: 'Your account',
      body: [
        'Give correct details and keep them up to date. Keep your sign-in private and tell us if you think someone else has used it. You can turn on two-step sign-in under Account.',
        'You must be able to enter into a contract to book work, sell or subscribe. If you act for a business, you must have its permission.',
        'You can stop using Doorlink at any time. To close your account, contact us through Support. Jobs already agreed, money owed and rights already earned continue.',
      ],
      solicitor: ['Should there be a minimum age, and what records must be kept after an account is closed?'],
    },
    {
      id: 'information',
      heading: 'Checking information',
      body: [
        'Manuals, specifications, rules and catalogue details come from manufacturers, public sources and members. We show where details came from when we know. They can be out of date or wrong, so check the current manual and the product itself before ordering, wiring or adjusting anything.',
        'The rules pages are general guidance. They do not say that a particular job complies with the law.',
        'If you find a mistake, tell us through Support so we can look at it.',
      ],
    },
    {
      id: 'your-content',
      heading: 'What you add',
      body: [
        'You keep ownership of the photos, reviews, listings, designs and files you add. You allow us to store, display and resize them so Doorlink can work, for example by showing your review on a business’s page.',
        'Only add things you have the right to share. We may hide or remove something that breaks our Acceptable use rules, and we will say why where we can.',
      ],
      solicitor: ['Is this licence wide enough for how photos, reviews and submitted manuals are used, and no wider than needed?'],
    },
    {
      id: 'availability',
      heading: 'When Doorlink isn’t available',
      body: [
        'We may need to change, pause or fix parts of Doorlink. We will give reasonable notice of a change that removes something you have paid for, and you may be entitled to a refund for the part you did not get.',
      ],
    },
    {
      id: 'responsibility',
      heading: 'If something goes wrong',
      body: [
        'The Australian Consumer Law gives you rights that no agreement can take away, including guarantees about goods and services. Nothing in our terms excludes, limits or changes them.',
        'Each of us is responsible for loss we cause by breaking these terms or by not taking reasonable care. Neither of us is responsible for the part of a loss the other caused or could reasonably have avoided.',
        'If you have a problem with work a business did, talk to it first, then report a problem on the job so we can help.',
      ],
      solicitor: [
        'Is any further limit on liability lawful and fair for consumers and for small businesses, given the consumer guarantees and unfair contract term rules?',
      ],
    },
    {
      id: 'suspending',
      heading: 'Suspending an account',
      body: [
        'We may limit or suspend an account for a serious or repeated breach of these terms, for fraud, or where people could be harmed. Unless waiting would put someone at risk or break the law, we will tell you the reason first and give you a chance to respond. You can ask us to look at the decision again through Support.',
      ],
    },
    {
      id: 'changes',
      heading: 'Changes to these terms',
      body: [
        'Each version has a number, a date and a note of what changed. A change does not affect a job you have already agreed to. If a change matters to you and you don’t accept it, you can close your account.',
        'Australian law applies, and you can use the courts and tribunals where you live.',
      ],
      solicitor: ['Which state’s law should govern, and how much notice of a material change is reasonable for consumers and for businesses?'],
    },
  ],
}
