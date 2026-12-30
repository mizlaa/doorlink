import type { LegalDocument } from '../types'

export const acceptableUse: LegalDocument = {
  id: 'acceptable-use',
  summary: 'Be honest, be safe and treat people well. These rules apply to everyone who uses Doorlink.',
  sections: [
    {
      id: 'dont',
      heading: 'What isn’t allowed',
      body: [
        {
          list: [
            'pretending to be someone else, or giving false licence, insurance, ABN or price details',
            'fake reviews, or offering money or pressure to change a review',
            'abuse, threats, discrimination or harassment',
            'unsafe, stolen, recalled or illegal goods and work',
            'sharing private details, photos or files without permission',
            'uploading a manual or picture you have no right to share',
            'spam, or using people’s contact details for anything but the job or sale',
            'trying to break in, get around limits, copy large amounts of data or see another business’s private prices',
            'uploading viruses or harmful files',
            'using AI previews to make offensive, misleading or private images of people.',
          ],
        },
      ],
    },
    {
      id: 'reviews',
      heading: 'Reviews',
      body: [
        'Write about your own job and what really happened. Leave out private details. You can be critical. We don’t hide a review just because a business dislikes it, and we don’t check negative reviews more strictly than positive ones.',
      ],
    },
    {
      id: 'reporting',
      heading: 'Reporting something',
      body: ['Use the report button where there is one, or contact us through Support. Tell us where it is and what is wrong. Don’t use reports to harass someone.'],
    },
    {
      id: 'what-we-do',
      heading: 'What we do',
      body: [
        'An admin looks at the report. We may leave the content up, ask for a change, hide or remove it, limit an account or suspend it. What we do depends on how serious it is and whether it has happened before. We keep a record of the decision and tell the person affected where we can.',
        'If you think we got it wrong, ask us through Support to look again.',
      ],
      solicitor: ['Do we need a separate process or timeframes for defamation complaints, copyright notices and the online safety laws?'],
    },
  ],
}
