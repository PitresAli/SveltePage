import "react";

// Lets `style={{ "--some-variable": value }}` type-check without a cast.
declare module "react" {
  interface CSSProperties {
    [variable: `--${string}`]: string | number | undefined;
  }
}
