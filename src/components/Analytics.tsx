"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";

// Public IDs, not secrets. The Tag Manager container loads the Analytics tag.
const GTM_ID = "GTM-5QZBGDWD";
const GA_ID = "G-6YFCZ3KGDG";

const PRIVATE_PATH = /^\/(admin|login|auth)(\/|$)/;

export default function Analytics() {
  const isPrivate = PRIVATE_PATH.test(usePathname());

  if (process.env.NODE_ENV !== "production" || isPrivate) return null;

  // The disable flag is a getter so that a tag loaded on a public page also
  // stays quiet if the visitor then moves to a private one without a reload.
  return (
    <>
      <Script id="gtm-init" strategy="afterInteractive">
        {`Object.defineProperty(window, "ga-disable-${GA_ID}", { get: () => ${PRIVATE_PATH}.test(location.pathname) });
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag("js", new Date());`}
      </Script>
      <Script src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`} strategy="afterInteractive" />
    </>
  );
}
