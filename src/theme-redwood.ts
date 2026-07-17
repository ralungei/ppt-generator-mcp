// Oracle Redwood Design System - Theme Configuration

export const RedwoodTheme = {
  // Typography
  fonts: {
    primary: "Oracle Sans",
    fallback: "Helvetica Neue, Arial, sans-serif"
  },

  // Signature Brand Colors
  brand: {
    oracleRed: "C74634",
    oracleBark: "312D2A"
  },

  // Secondary Colors
  secondary: {
    brandYellow: "F0CC71",
    brandGreen: "5F7D4F",
    beige40: "E9E1CA",
    slate60: "A9BBBC",
    datePine100: "69777B",
    hcmRose100: "A36472",
    devPebble100: "6F757E",
    financeTeal100: "4F7D7B",
    cxPlum110: "796087",
    gbuLilac100: "6B7494",
    scmSienna100: "AA643B",
    netsuiteOcean100: "437C94",
    brandNeutral100: "7A736E",
    ociPine100: "4C825C"
  },

  // Functional Colors
  functional: {
    linkBlue120: "0068BC",
    accentYellow50: "F0CC71",
    textWhite: "FFFFFF",
    textNeutral190: "161513"
  },

  // Presentation defaults
  presentation: {
    // Title slide
    titleSlide: {
      backgroundColor: "FFFFFF",
      titleColor: "312D2A",      // Oracle Bark
      titleFontSize: 44,
      subtitleColor: "69777B",   // Date Pine 100
      subtitleFontSize: 24
    },

    // Content slides
    contentSlide: {
      backgroundColor: "FFFFFF",
      titleColor: "312D2A",      // Oracle Bark
      titleFontSize: 32,
      bulletColor: "161513",     // Text Neutral 190
      bulletFontSize: 18,
      accentColor: "C74634"      // Oracle Red
    },

    // Icon styling
    icon: {
      color: "C74634",           // Oracle Red
      size: 80
    },

    // Slide transition (pptxgenjs format)
    transition: {
      type: "push" as const,
      dir: "u" as const   // up (from bottom)
    }
  }
};

// Helper function to get font family string
export function getFontFamily(): string {
  return `${RedwoodTheme.fonts.primary}, ${RedwoodTheme.fonts.fallback}`;
}

// Color palette for variety in slides (accent colors)
export const accentColors = [
  RedwoodTheme.brand.oracleRed,
  RedwoodTheme.secondary.ociPine100,
  RedwoodTheme.secondary.financeTeal100,
  RedwoodTheme.secondary.netsuiteOcean100,
  RedwoodTheme.secondary.brandGreen
];
