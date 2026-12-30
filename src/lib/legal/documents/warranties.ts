import type { LegalDocument } from '../types'

export const warranties: LegalDocument = {
  id: 'warranties',
  summary:
    'A warranty is an extra promise from a business or manufacturer. It adds to your rights under the Australian Consumer Law and never replaces them.',
  sections: [
    {
      id: 'who',
      heading: 'Who gives the warranty',
      body: [
        'The business that did the work gives any workmanship warranty. The manufacturer or the seller gives any product warranty. A quote may show the business’s warranty in a few words. Ask for the full terms before you accept.',
        'Doorlink does not give a warranty on products or work supplied by others.',
      ],
      solicitor: ['Is Doorlink a “supplier” of any goods sold through it, so that a warranty or guarantee claim could be made against it?'],
    },
    {
      id: 'paper',
      heading: 'What a warranty document must include',
      body: [
        'A business that gives you a written warranty must clearly state:',
        {
          list: [
            'its name, business address, phone number and email, if it has one',
            'what is covered and for how long',
            'what you need to do to claim, and where to send the claim',
            'who pays the costs of claiming, and how you get them back',
            'that the warranty is on top of your other rights',
            'the exact consumer law wording set by regulation.',
          ],
        },
        'You should be given it with the product or work, not just a link to a website.',
      ],
      solicitor: [
        'Copy the mandatory wording for goods, for services and for goods with services from regulation 90 of the Competition and Consumer Regulations 2010 on the Federal Register of Legislation (compilation No. 100, 1 September 2026, was the latest found on 30 December 2026). It is not quoted here because the full text could not be opened and checked. Businesses need it on the warranty certificate in the compliance pack.',
      ],
    },
    {
      id: 'claiming',
      heading: 'Making a claim',
      body: [
        'Contact the business on your quote or invoice and tell it what is wrong. Your job, invoices and receipts on Doorlink show the dates and amounts. If you sell the house, ask the business if the warranty passes to the new owner.',
      ],
    },
    {
      id: 'not-covered',
      heading: 'Looking after it',
      body: [
        'A warranty may ask for regular servicing or leave out misuse and normal wear. These limits apply only to the extra warranty. If goods or work have not lasted a reasonable time, you may still have rights after the warranty ends.',
      ],
    },
  ],
}
