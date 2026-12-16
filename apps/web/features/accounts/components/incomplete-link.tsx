import { TextLink } from '@/components/text-link';
import { FormHeading } from './form-heading';

/** Shown when an emailed link was opened without its token. */
export function IncompleteLink({ href, action }: { href: string; action: string }) {
  return (
    <>
      <FormHeading title="This link is incomplete">
        Open the link from your email again, or copy all of it into your browser.
      </FormHeading>
      <TextLink href={href}>{action}</TextLink>
    </>
  );
}
