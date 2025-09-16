import { useEffect } from "react";

interface SEOHeadProps {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
  type?: "website" | "article";
  noIndex?: boolean;
}

export function SEOHead({
  title = "FormFlow - Transform Google Forms into Typeform-style Experiences",
  description = "Convert any Google Form into a beautiful, one-question-per-screen experience with smooth transitions and professional themes. No setup required - just paste your form URL.",
  image = "/og-image.png",
  url,
  type = "website",
  noIndex = false
}: SEOHeadProps) {
  
  useEffect(() => {
    // Set document title
    document.title = title;

    // Helper function to set or update meta tags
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

    // Basic meta tags
    setMetaTag("description", description, "name");
    if (noIndex) {
      setMetaTag("robots", "noindex, nofollow", "name");
    }

    // Open Graph tags
    setMetaTag("og:title", title);
    setMetaTag("og:description", description);
    setMetaTag("og:type", type);
    if (url) {
      setMetaTag("og:url", url);
    }
    if (image) {
      const fullImageUrl = image.startsWith("http") ? image : `${window.location.origin}${image}`;
      setMetaTag("og:image", fullImageUrl);
      setMetaTag("og:image:alt", title);
    }
    setMetaTag("og:site_name", "FormFlow");

    // Twitter Card tags
    setMetaTag("twitter:card", "summary_large_image", "name");
    setMetaTag("twitter:title", title, "name");
    setMetaTag("twitter:description", description, "name");
    if (image) {
      const fullImageUrl = image.startsWith("http") ? image : `${window.location.origin}${image}`;
      setMetaTag("twitter:image", fullImageUrl, "name");
    }

    // Additional SEO tags
    setMetaTag("format-detection", "telephone=no", "name");
    setMetaTag("viewport", "width=device-width, initial-scale=1.0", "name");

    // Canonical URL
    if (url) {
      const existingCanonical = document.querySelector('link[rel="canonical"]');
      if (existingCanonical) {
        existingCanonical.setAttribute("href", url);
      } else {
        const canonical = document.createElement("link");
        canonical.setAttribute("rel", "canonical");
        canonical.setAttribute("href", url);
        document.head.appendChild(canonical);
      }
    }

  }, [title, description, image, url, type, noIndex]);

  return null; // This component doesn't render anything
}

// Pre-configured SEO heads for common pages
export const HomeSEO = () => (
  <SEOHead
    title="FormFlow - Transform Google Forms into Beautiful Typeform-style Experiences"
    description="Convert any Google Form into a stunning, one-question-per-screen experience with smooth animations and professional themes. No setup required - just paste your form URL and customize."
    url={window.location.href}
  />
);

export const FeaturesSEO = () => (
  <SEOHead
    title="Features - FormFlow Form Enhancement Platform"
    description="Discover FormFlow's powerful features: one-question-per-screen design, professional themes, mobile-responsive layouts, progress tracking, and seamless Google Forms integration."
    url={window.location.href}
  />
);

export const HowItWorksSEO = () => (
  <SEOHead
    title="How It Works - FormFlow Setup Guide"
    description="Learn how to transform your Google Forms in 3 simple steps: paste your form URL, customize with professional themes, and share your enhanced form experience."
    url={window.location.href}
  />
);

export const PrivacySEO = () => (
  <SEOHead
    title="Privacy Policy - FormFlow"
    description="Learn how FormFlow protects your privacy. We process form data securely, use minimal cookies, and submit responses directly to your Google Forms."
    url={window.location.href}
    noIndex={true}
  />
);

export const TermsSEO = () => (
  <SEOHead
    title="Terms of Service - FormFlow"
    description="FormFlow's terms of service and usage guidelines for our Google Forms enhancement platform."
    url={window.location.href}
    noIndex={true}
  />
);

export const FormDisplaySEO = ({ formTitle }: { formTitle?: string }) => (
  <SEOHead
    title={formTitle ? `${formTitle} - FormFlow Enhanced Form` : "Enhanced Form Experience - FormFlow"}
    description={formTitle ? `Complete this enhanced version of "${formTitle}" with a beautiful, one-question-per-screen experience.` : "An enhanced form experience with professional design and smooth interactions."}
    url={window.location.href}
    noIndex={true} // Don't index individual form pages
  />
);