import { redirect } from 'next/navigation'

// Someone shortened a link to one business. Hiring starts here.
export default function BusinessesIndex() {
  redirect('/request-technician')
}
