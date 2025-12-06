import { Extension } from '@tiptap/core'
import Suggestion from '@tiptap/suggestion'
import tippy from 'tippy.js'

const SlashMenu = Extension.create({
    name: 'slashMenu',

    addOptions() {
        return {
            suggestion: {
                char: '/',
                command: ({ editor, range, props }) => {
                    props.command({ editor, range })
                },
            },
        }
    },

    addProseMirrorPlugins() {
        return [
            Suggestion({
                editor: this.editor,
                ...this.options.suggestion,
            }),
        ]
    },
})

const getSuggestionItems = ({ query }) => {
    return [
        {
            title: 'Heading 1',
            icon: 'ri-h-1',
            command: ({ editor, range }) => {
                editor.chain().focus().deleteRange(range).setNode('heading', { level: 1 }).run()
            },
        },
        {
            title: 'Heading 2',
            icon: 'ri-h-2',
            command: ({ editor, range }) => {
                editor.chain().focus().deleteRange(range).setNode('heading', { level: 2 }).run()
            },
        },
        {
            title: 'Bullet List',
            icon: 'ri-list-unordered',
            command: ({ editor, range }) => {
                editor.chain().focus().deleteRange(range).toggleBulletList().run()
            },
        },
        {
            title: 'Code Block',
            icon: 'ri-code-box-line',
            command: ({ editor, range }) => {
                editor.chain().focus().deleteRange(range).toggleCodeBlock().run()
            },
        },
        {
            title: 'Table',
            icon: 'ri-table-line',
            command: ({ editor, range }) => {
                editor.chain().focus().deleteRange(range).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
            },
        },
        {
            title: 'Image',
            icon: 'ri-image-line',
            command: ({ editor, range }) => {
                const url = prompt('Enter image URL:')
                if (url) {
                    editor.chain().focus().deleteRange(range).setImage({ src: url }).run()
                }
            },
        },
        {
            title: 'Formula',
            icon: 'ri-functions',
            command: ({ editor, range }) => {
                const latex = prompt('Enter LaTeX formula:', 'E=mc^2')
                if (latex) {
                    editor.chain().focus().deleteRange(range).insertContent({ type: 'math', attrs: { latex } }).run()
                }
            },
        },
    ].filter(item => item.title.toLowerCase().startsWith(query.toLowerCase()))
}

const renderSuggestion = () => {
    let component
    let popup

    return {
        onStart: props => {
            component = document.createElement('div')
            component.classList.add('slash-menu')

            props.items.forEach((item, index) => {
                const button = document.createElement('button')
                button.classList.add('slash-menu-item')
                if (index === 0) button.classList.add('is-selected')

                const icon = document.createElement('i')
                icon.className = item.icon

                const text = document.createElement('span')
                text.textContent = item.title

                button.appendChild(icon)
                button.appendChild(text)

                button.onclick = () => item.command(props)
                button.onmouseenter = () => {
                    component.querySelectorAll('.slash-menu-item').forEach(el => el.classList.remove('is-selected'))
                    button.classList.add('is-selected')
                }

                component.appendChild(button)
            })

            if (!props.clientRect) {
                return
            }

            popup = tippy('body', {
                getReferenceClientRect: props.clientRect,
                appendTo: () => document.body,
                content: component,
                showOnCreate: true,
                interactive: true,
                trigger: 'manual',
                placement: 'bottom-start',
            })
        },

        onUpdate: props => {
            component.innerHTML = ''
            props.items.forEach((item, index) => {
                const button = document.createElement('button')
                button.classList.add('slash-menu-item')
                if (index === 0) button.classList.add('is-selected')

                const icon = document.createElement('i')
                icon.className = item.icon

                const text = document.createElement('span')
                text.textContent = item.title

                button.appendChild(icon)
                button.appendChild(text)

                button.onclick = () => item.command(props)
                button.onmouseenter = () => {
                    component.querySelectorAll('.slash-menu-item').forEach(el => el.classList.remove('is-selected'))
                    button.classList.add('is-selected')
                }

                component.appendChild(button)
            })

            if (!props.clientRect) {
                return
            }

            popup[0].setProps({
                getReferenceClientRect: props.clientRect,
            })
        },

        onKeyDown: props => {
            if (props.event.key === 'Escape') {
                popup[0].hide()
                return true
            }

            if (props.event.key === 'Enter') {
                const selected = component.querySelector('.is-selected')
                if (selected) {
                    selected.click()
                    return true
                }
            }

            if (props.event.key === 'ArrowDown') {
                const selected = component.querySelector('.is-selected')
                if (selected && selected.nextElementSibling) {
                    selected.classList.remove('is-selected')
                    selected.nextElementSibling.classList.add('is-selected')
                    return true
                }
            }

            if (props.event.key === 'ArrowUp') {
                const selected = component.querySelector('.is-selected')
                if (selected && selected.previousElementSibling) {
                    selected.classList.remove('is-selected')
                    selected.previousElementSibling.classList.add('is-selected')
                    return true
                }
            }

            return false
        },

        onExit: () => {
            popup[0].destroy()
            component.remove()
        },
    }
}

export { SlashMenu, getSuggestionItems, renderSuggestion }
