# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

## Figma prototype

[View the ChamaTrack Figma prototype](https://www.figma.com/proto/O3a0oW269dtNRNA4SgeUcQ/ChamaTrack?node-id=3-2&p=f&t=dPWLpNA90cTK35f8-1&scaling=min-zoom&content-scaling=fixed&page-id=0%3A1)

## Presentation slides

[View the ChamaTrack presentation](https://docs.google.com/presentation/d/1syqCLdpbntKbNDEiVIMVthocxpWzrmstAFTAmvKnRXg/edit?usp=sharing)

## Paystack demo setup

Create a root-level `.env.local` file and add your Paystack public test key:

```env
VITE_PAYSTACK_PUBLIC_KEY=pk_test_your-key
```

Restart the Vite server after changing environment variables. Never put a
Paystack secret key in this frontend app. The dashboard keeps demo contribution
totals in browser memory; payment callbacks are not server-side verification and
must not be used to confirm real payments.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
