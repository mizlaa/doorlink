import { redirect } from 'next/navigation'

// Someone shortened a link to one technician. Hiring starts here.
export default function TechniciansIndex() {
  redirect('/request-technician')
}
