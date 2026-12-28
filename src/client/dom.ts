export const $ = <T extends HTMLElement>(selector: string, parent: ParentNode = document) => parent.querySelector<T>(selector)!
