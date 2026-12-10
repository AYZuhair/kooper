# Logo Assets

This directory contains the logo assets for the Kooper AI application.

## File Location

The logo files are stored in `client/public/images/` to ensure they are properly served by the Angular development server and production build.

## Available Logo Variants

- **`logo-text.png`** - Main logo with text, used in navigation and footer
- **`white-logo.png`** - White version of the logo, used in dark mode
- **`dark-logo.png`** - Dark version of the logo, used in light mode
- **`transparent-logo.png`** - Transparent background logo, used in hero sections

## Usage

The application uses a `LogoComponent` that automatically handles theme switching:

```typescript
// Basic usage
<app-logo variant="text" [height]="40"></app-logo>

// With custom styling
<app-logo variant="transparent" [height]="120" [width]="120" cssClass="hero-logo"></app-logo>

// Disable auto theme switching
<app-logo variant="dark" [height]="40" [autoTheme]="false"></app-logo>
```

## Variants

- `text` - Uses /images/logo-text.png, automatically switches to /images/white-logo.png in dark mode
- `dark` - Always uses /images/dark-logo.png
- `white` - Always uses /images/white-logo.png
- `transparent` - Always uses /images/transparent-logo.png

## Implementation Details

The `LogoComponent` automatically detects theme changes and switches between light and dark variants as needed. This ensures consistent branding across all themes without manual intervention.

## File Paths

All logo files are served from the root `/images/` path:

- `/images/logo-text.png`
- `/images/white-logo.png`
- `/images/dark-logo.png`
- `/images/transparent-logo.png`
