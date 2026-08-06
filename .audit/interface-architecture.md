# Interface architecture

## Decision

Use the Graphite Ledger direction from arena candidate 1. The app gets one grouped route registry, one responsive shell, one simple embedded-workspace wrapper, and one semantic token system. Existing business queries, mutations, and API boundaries stay where they are.

The desktop shell uses a readable graphite rail. The mobile shell uses a compact sticky header and a native modal drawer. Page content starts immediately below the header at narrow widths. The navigation region scrolls independently on short desktop viewports.

Pages use a visible hierarchy instead of nested bento containers. The order is page heading, optional compact summary, primary work surface, then subordinate detail. Cards are reserved for independently actionable units. Tables remain tables inside labeled horizontal overflow regions.

## Synthesis

Candidate 1 is the base because it keeps route identity separate from migration state and defines the clearest responsive and keyboard contract. Candidate 2 contributed construction-time route validation, the rule that temporary adapters stay outside the token foundation, and the decision to keep DM Sans.

The iframe message bridge proposed by both candidates is rejected for this implementation. The existing workspaces are same-origin static documents with compatible class patterns. A shared stylesheet and a cataloged wrapper produce the required visual consistency without adding a protocol, resize observer, or second state channel.

The generic page builder and broad component library proposals are also rejected. Shared code is limited to behavior and policy that already repeat across routes.

## Verification contract

- The route registry contains all 15 authenticated destinations with unique ids and paths.
- At 320 px, main content is visible in the first viewport and the drawer restores focus after closing.
- At desktop widths, the rail stays visible and its navigation scrolls on short viewports.
- Every embedded route uses the same host sizing and shared workspace stylesheet.
- Tests, TypeScript, and the production build pass.
- The authenticated route set is inspected in the browser at mobile and desktop widths.
