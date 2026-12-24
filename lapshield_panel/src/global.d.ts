// Global type definitions
declare module '*.svg' {
  import React from 'react';
  export const ReactComponent: React.FC<React.SVGProps<SVGSVGElement>>;
  const src: string;
  export default src;
}

declare module '*.png' {
  const src: string;
  export default src;
}

declare module '*.jpg' {
  const src: string;
  export default src;
}

declare module '*.json' {
  const value: any;
  export default value;
}

declare module '*.css' {
  const content: Record<string, string>;
  export default content;
}
