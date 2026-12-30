import type { LegalDocument } from '../types'

export const privacy: LegalDocument = {
  id: 'privacy',
  summary:
    'We collect what we need to run your account, get you prices and look after your jobs. We share your details with the business you choose, and with the companies that help run Doorlink. We don’t sell them.',
  sections: [
    {
      id: 'who',
      heading: 'Who looks after your information',
      body: [
        { operator: true },
        'For your account and the Doorlink service, that is us. A business you book also keeps its own records about you and is responsible for them.',
      ],
      solicitor: [
        'Is the operator covered by the Privacy Act 1988 (turnover, trading in personal information, or by choice under section 6EA)? This policy is written as if the Australian Privacy Principles apply.',
      ],
    },
    {
      id: 'what',
      heading: 'What we collect',
      body: [
        {
          list: [
            'Account: your name, email, phone, role and, for businesses, business name, ABN, location, licence and insurance details.',
            'Jobs: your designs, postcode, site address, preferred times, notes, quotes, bookings, prices, photos and job updates.',
            'Payments: amounts, dates and references. Card details go to Stripe. We don’t see or keep your card number.',
            'Messages, reviews, support requests, reports and the listings you create.',
            'Business records a business enters, such as customers, properties, appointments, invoices, stock and inspections.',
            'Compliance pack details a business enters, including emergency contacts and insurance.',
            'Security: sign-in records, codes used for two-step sign-in, a scrambled form of your network address used to stop abuse, and a log of important changes.',
            'Which version of our terms you accepted, and when.',
          ],
        },
        'We get this from you, from a business or customer you deal with on Doorlink, and from Stripe and our message providers when they tell us a payment or message went through.',
        'You can browse manuals, products and designs without an account. If you don’t give us your contact details, we can’t arrange quotes or bookings.',
      ],
      solicitor: [
        'Businesses enter details about their own customers and workers. What collection notice should those people get, and who must give it?',
      ],
    },
    {
      id: 'why',
      heading: 'Why we use it',
      body: [
        {
          list: [
            'to run your account and keep it secure',
            'to get you quotes, pass on bookings and handle payments, refunds and problems',
            'to send messages about your quotes, jobs, invoices and appointments',
            'to check business details and moderate reviews, listings and manuals',
            'to understand how Doorlink is used and improve it',
            'to meet our legal obligations.',
          ],
        },
        'We only send marketing if you have agreed to it, and every marketing message will have a way to stop.',
      ],
    },
    {
      id: 'automated',
      heading: 'What computers decide',
      body: [
        'Prices: when you compare quotes, a program checks which approved businesses with a current plan cover your postcode and supply the product. It then works out prices from the size and options you chose and each business’s own price list. A person at the business still confirms the booking.',
        'Order: quotes are shown lowest price first unless you choose another order. Jobs shown to installers are sorted by the areas and services they say they cover.',
        'Manuals: when switched on, an AI tool gives a first opinion on a manual someone sends in. A person makes the final decision.',
        'Limits: a program slows down or blocks repeated attempts, such as many failed sign-ins.',
      ],
      solicitor: [
        'Does automated matching, pricing or work allocation “significantly affect” people so that APP 1.7 to 1.9 disclosure (in force since 10 December 2026) applies, and is this description enough?',
      ],
    },
    {
      id: 'sharing',
      heading: 'Who sees it',
      body: [
        {
          list: [
            'Businesses. When you compare quotes, each business that can price your design sees your first name, postcode and design. When you book, the business you choose also gets your name, phone, address and notes. If you post a job, installers see the job, your suburb and postcode, and the one you hire gets your contact details. If you ask for a site measure, the companies you choose see your first name, suburb, design, times and notes, and the first to accept gets your address and contact details.',
            'Customers. A business’s public profile shows its name, location, reviews and the details it chooses to show.',
            'Marketplace members. If you list something for sale, a signed-in member who presses “I’m interested” gets your name and email.',
            'Anyone, for things you make public, such as reviews and shared design or invoice links.',
            'Authorities, where the law requires or allows it.',
          ],
        },
        'We also use other companies to run Doorlink. Each gets only what it needs, and only when that feature is switched on:',
        {
          list: [
            'Supabase: sign-in, database and file storage',
            'Stripe: card payments, refunds, business payment accounts and subscriptions',
            'Resend: email',
            'Twilio: appointment texts',
            'OpenAI: AI pictures of a design, including a photo you choose to add',
            'Anthropic: the first check of manuals people send in',
            'our website host.',
          ],
        },
      ],
      solicitor: [
        'Confirm the final list of providers, the contract and data processing terms held with each, and whether marketplace sellers should agree more clearly before their email is shown.',
      ],
    },
    {
      id: 'overseas',
      heading: 'Information outside Australia',
      body: [
        'Some of these companies store or handle information outside Australia, including in the United States. When we share personal information with them we take reasonable steps to make sure it is protected.',
      ],
      solicitor: [
        'List each provider’s processing countries from its current terms. The countries must be named here where practicable (APP 1 and APP 5), and the APP 8 steps confirmed.',
      ],
    },
    {
      id: 'photos',
      heading: 'Your photos and AI pictures',
      body: [
        'If you add a photo to make an AI picture, we send it to OpenAI with your design and note. Doorlink does not keep the original photo. We keep the finished picture and a fingerprint of the photo, so the same request does not have to be made twice.',
        'Leave out people, number plates and anything private. Photos on jobs and reviews are kept with that job or review.',
      ],
      solicitor: ['What do OpenAI’s and Anthropic’s current business terms say about keeping inputs and training on them? State it here.'],
    },
    {
      id: 'cookies',
      heading: 'Cookies and your device',
      body: [
        'We use cookies to keep you signed in and to remember a two-step sign-in. Your browser may also remember small choices, such as hiding the intro. We don’t use advertising cookies.',
      ],
    },
    {
      id: 'keeping',
      heading: 'Keeping and protecting it',
      body: [
        'Information is sent over encrypted connections. Access is limited to people who need it, and admins use two-step sign-in. No system is perfectly secure.',
        'We keep account, job and payment records while your account is open and for as long as we need them for tax, warranty, safety and disputes. Then we delete them or remove what identifies you.',
        'If a data breach is likely to cause you serious harm, we will tell you and the Office of the Australian Information Commissioner.',
      ],
      solicitor: ['Set a retention period for each kind of record. The app has no automatic deletion yet, so this must be done by hand until it is built.'],
    },
    {
      id: 'your-choices',
      heading: 'See, fix or delete your information',
      body: [
        'You can change most details in your account. To see, correct or delete anything else, or to complain about how we handled it, contact us through Support. We will confirm who you are and answer within 30 days. If we can’t do what you ask, we will explain why.',
        'If you are not happy with our answer you can complain to the Office of the Australian Information Commissioner at oaic.gov.au.',
      ],
    },
  ],
}
