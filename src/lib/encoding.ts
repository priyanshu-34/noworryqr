/** Safe for cookies, and for text that is not plain ASCII. */
export const encode = (value: unknown) => btoa(encodeURIComponent(JSON.stringify(value)))
export const decode = (text: string) => JSON.parse(decodeURIComponent(atob(text)))
