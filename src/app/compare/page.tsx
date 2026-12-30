import { redirect } from 'next/navigation'

// A comparison lives at /compare/<reference>; this is the list they are in.
export default function CompareIndex() {
  redirect('/quotes')
}
