import { useEffect } from "react";

interface SEOHeadProps {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
  type?: "website" | "article";
  noIndex?: boolean;
}

const SITE_NAME = "Fyll";
const DEFAULT_TITLE = "Fyll - Turn Google Forms into Forms People Actually Complete";
const DEFAULT_DESCRIPTION = "86% more responses with one-question-per-screen forms. Convert any Google Form in seconds with shareable fyll.cc links. Free, no coding required.";
const DEFAULT_IMAGE = "/og-image.png";

export function SEOHead({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESCRIPTION,
  image = DEFAULT_IMAGE,
  url,
  type = "website",
  noIndex = false
}: SEOHeadProps) {

  useEffect(() => {
    document.title = title;

    const setMetaTag = (property: string, content: string, nameAttr = "property") => {
      const existingTag = document.querySelector(`meta[${nameAttr}="${property}"]`);
      if (existingTag) {
        existingTag.setAttribute("content", content);
      } else {
        const meta = document.createElement("meta");
        meta.setAttribute(nameAttr, property);
        meta.setAttribute("content", content);
        document.head.appendChild(meta);
      }
    };

    setMetaTag("description", description, "name");
    if (noIndex) {
      setMetaTag("robots", "noindex, nofollow", "name");
    } else {
      setMetaTag("robots", "index, follow", "name");
    }

    setMetaTag("og:title", title);
    setMetaTag("og:description", description);
    setMetaTag("og:type", type);
    setMetaTag("og:site_name", SITE_NAME);

    if (url) {
      setMetaTag("og:url", url);
    }
    if (image) {
      const fullImageUrl = image.startsWith("http") ? image : `${window.location.origin}${image}`;
      setMetaTag("og:image", fullImageUrl);
      setMetaTag("og:image:width", "1200");
      setMetaTag("og:image:height", "630");
      setMetaTag("og:image:alt", title);
    }

    setMetaTag("twitter:card", "summary_large_image", "name");
    setMetaTag("twitter:site", "@fyllcc", "name");
    setMetaTag("twitter:title", title, "name");
    setMetaTag("twitter:description", description, "name");
    if (image) {
      const fullImageUrl = image.startsWith("http") ? image : `${window.location.origin}${image}`;
      setMetaTag("twitter:image", fullImageUrl, "name");
    }

    setMetaTag("format-detection", "telephone=no", "name");
    setMetaTag("theme-color", "#0d9488", "name");

    if (url) {
      let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement;
      if (canonical) {
        canonical.href = url;
      } else {
        canonical = document.createElement("link");
        canonical.rel = "canonical";
        canonical.href = url;
        document.head.appendChild(canonical);
      }
    }

  }, [title, description, image, url, type, noIndex]);

  return null;
}

export const HomeSEO = () => (
  <SEOHead
    title="Fyll - Turn Google Forms into Forms People Actually Complete"
    description="86% more responses with one-question-per-screen forms. Convert any Google Form in seconds with shareable fyll.cc links. Free, no coding required."
    url={typeof window !== 'undefined' ? window.location.origin : 'https://fyll.cc'}
  />
);

export const FeaturesSEO = () => (
  <SEOHead
    title="Features - Fyll Form Enhancement Platform"
    description="Discover Fyll's powerful features: one-question-per-screen design, professional themes, mobile-first layouts, progress tracking, and seamless Google Forms integration."
    url={typeof window !== 'undefined' ? `${window.location.origin}/features` : 'https://fyll.cc/features'}
  />
);

export const HowItWorksSEO = () => (
  <SEOHead
    title="How It Works - Fyll 60-Second Setup Guide"
    description="Get more Google Form responses in 60 seconds: paste your form URL, choose a theme, share your fyll.cc link. No account required."
    url={typeof window !== 'undefined' ? `${window.location.origin}/how-it-works` : 'https://fyll.cc/how-it-works'}
  />
);

export const PricingSEO = () => (
  <SEOHead
    title="Pricing - Fyll Free & Premium Plans"
    description="Start free with Fyll. Upgrade for unlimited forms, custom branding, analytics, and team collaboration. No credit card required to start."
    url={typeof window !== 'undefined' ? `${window.location.origin}/pricing` : 'https://fyll.cc/pricing'}
  />
);

export const PrivacySEO = () => (
  <SEOHead
    title="Privacy Policy - Fyll"
    description="Learn how Fyll protects your privacy. We process form data securely, use minimal cookies, and submit responses directly to your Google Forms."
    url={typeof window !== 'undefined' ? `${window.location.origin}/privacy` : 'https://fyll.cc/privacy'}
    noIndex={true}
  />
);

export const TermsSEO = () => (
  <SEOHead
    title="Terms of Service - Fyll"
    description="Fyll's terms of service and usage guidelines for our Google Forms enhancement platform."
    url={typeof window !== 'undefined' ? `${window.location.origin}/terms` : 'https://fyll.cc/terms'}
    noIndex={true}
  />
);

export const DashboardSEO = () => (
  <SEOHead
    title="Dashboard - Fyll"
    description="Manage your enhanced forms, view analytics, and customize themes from your Fyll dashboard."
    noIndex={true}
  />
);

export const FormDisplaySEO = ({ formTitle }: { formTitle?: string }) => (
  <SEOHead
    title={formTitle ? `${formTitle} | Fyll` : "Enhanced Form - Fyll"}
    description={formTitle ? `Complete "${formTitle}" with a beautiful, one-question-per-screen experience powered by Fyll.` : "An enhanced form experience with professional design and smooth interactions."}
    url={typeof window !== 'undefined' ? window.location.href : undefined}
    noIndex={true}
  />
);

export const LoginSEO = () => (
  <SEOHead
    title="Sign In - Fyll"
    description="Sign in to your Fyll account to manage your forms and access premium features."
    noIndex={true}
  />
);

export const SignupSEO = () => (
  <SEOHead
    title="Create Account - Fyll"
    description="Create a free Fyll account to save your forms, unlock premium themes, and access analytics."
    noIndex={true}
  />
);
