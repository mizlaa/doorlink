import type { LegalDocument } from '../types'

export const aiPreviews: LegalDocument = {
  id: 'ai-previews',
  summary: 'Designs and AI pictures help you imagine a product. They are not a measurement, a photo of the real product or a promise of how it will look.',
  sections: [
    {
      id: 'designs',
      heading: '3D designs',
      body: [
        'The designer uses the sizes and options you choose. Colours look different on each screen, and the house, light and scale are examples. It does not check your structure, clearances, power, wind rating or local rules.',
        'Some options may not be made by the business you choose. The written quote says what you are buying. Ask for a colour or material sample if the look matters.',
      ],
    },
    {
      id: 'pictures',
      heading: 'AI pictures',
      body: [
        'An AI tool from OpenAI makes these pictures. It can change your house, get sizes or hardware wrong, or show something that can’t be built. They show a general product, not a real brand or model.',
        'Don’t use one to measure, order, get approval or judge safety. A business must not show an AI picture as a photo of its finished work.',
      ],
    },
    {
      id: 'your-photo',
      heading: 'Your photo',
      body: [
        'A photo is optional. If you add one, it is sent to OpenAI to make the picture. Use a photo of your own place, or one you have permission to use. Leave out people, number plates and anything private. The Privacy policy explains what we keep.',
      ],
      solicitor: ['Should people actively agree on the upload screen before a photo is sent overseas, and who owns the finished picture under OpenAI’s terms?'],
    },
    {
      id: 'free',
      heading: 'Free, with limits',
      body: ['AI pictures are free for customers. There are fair-use limits each hour and day, and they may not always be available. If two people ask for exactly the same picture, both may get the same one.'],
    },
    {
      id: 'rights',
      heading: 'If the real thing is different',
      body: [
        'The finished product must match the quote and anything the business told you it would be. If it doesn’t, you have rights under the Australian Consumer Law, and this page does not change them.',
      ],
    },
  ],
}
