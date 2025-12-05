/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        tier: {
          s: "#ff7f7f",
          a: "#ffbf7f",
          b: "#ffdf7f",
          c: "#ffff7f",
          d: "#bfff7f",
          f: "#7fbfff",
        },
      },
    },
  },
  plugins: [],
};
