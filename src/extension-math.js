import { Node, mergeAttributes, InputRule } from '@tiptap/core'
import katex from 'katex'

export const MathExtension = Node.create({
    name: 'math',

    group: 'inline',

    inline: true,

    atom: true,

    addAttributes() {
        return {
            latex: {
                default: 'x',
            },
        }
    },

    parseHTML() {
        return [
            {
                tag: 'span[data-type="math"]',
            },
        ]
    },

    renderHTML({ HTMLAttributes }) {
        return ['span', mergeAttributes(HTMLAttributes, { 'data-type': 'math' })]
    },

    addNodeView() {
        return ({ node, getPos, editor }) => {
            const dom = document.createElement('span')
            dom.classList.add('math-node')
            dom.style.cursor = 'pointer'
            dom.title = 'Click to edit'

            const render = () => {
                try {
                    katex.render(node.attrs.latex, dom, {
                        throwOnError: false,
                        displayMode: false, // Inline math
                    })
                } catch (e) {
                    dom.textContent = node.attrs.latex
                }
            }

            render()

            dom.addEventListener('click', () => {
                const latex = prompt('Enter LaTeX formula:', node.attrs.latex)
                if (latex !== null) {
                    if (typeof getPos === 'function') {
                        editor.commands.updateAttributes('math', { latex })
                    }
                }
            })

            return {
                dom,
                update: (updatedNode) => {
                    if (updatedNode.type.name !== this.name) return false
                    node = updatedNode
                    render()
                    return true
                }
            }
        }
    },

    addInputRules() {
        return [
            new InputRule({
                find: /\$\$(.+?)\$\$$/,
                handler: ({ state, range, match }) => {
                    const { tr } = state
                    const start = range.from
                    const end = range.to
                    const latex = match[1]

                    if (latex) {
                        tr.replaceWith(start, end, this.type.create({ latex }))
                    }
                }
            }),
        ]
    },
})
