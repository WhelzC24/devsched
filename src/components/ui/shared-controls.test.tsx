// @vitest-environment jsdom
import { createRef, useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { Button } from '@/components/base/buttons/button'
import { Table } from '@/components/application/table/table'
import { Input } from '@/components/base/input/input'
import { Select, SelectItem } from '@/components/base/select/select'

afterEach(cleanup)

it('prevents a loading link from navigating or activating callbacks', () => {
  const activate = vi.fn()
  render(<Button href="https://example.test" isLoading onClick={activate}>Upload</Button>)
  const link = screen.getByRole('link', { name: 'Upload' })
  expect(link.getAttribute('aria-disabled')).toBe('true')
  expect(link.getAttribute('aria-busy')).toBe('true')
  fireEvent.click(link)
  expect(activate).not.toHaveBeenCalled()
  expect(link.getAttribute('href')).toBeNull()
})

it('keeps internal router links and explicit form submission working', () => {
  function Location() { return <output>{useLocation().pathname}</output> }
  const submit = vi.fn(event => event.preventDefault())
  render(<MemoryRouter><Location /><Button href="/tasks">Tasks</Button><form onSubmit={submit}><Button>Details</Button><Button type="submit">Save</Button></form></MemoryRouter>)
  fireEvent.click(screen.getByRole('link', { name: 'Tasks' }))
  expect(screen.getByRole('status').textContent).toBe('/tasks')
  fireEvent.click(screen.getByRole('button', { name: 'Details' }))
  expect(submit).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(submit).toHaveBeenCalledOnce()
})

it('preserves controlled input, ref, required and combined hint semantics', () => {
  const inputRef = createRef<HTMLInputElement>()
  function Field() {
    const [value, setValue] = useState('')
    return <><span id="extra">Extra context</span><Input label="Title" value={value} onChange={event => setValue(event.target.value)} ref={inputRef} hint="Enter a title" isInvalid isRequired aria-describedby="extra" /></>
  }
  render(<Field />)
  const input = screen.getByRole('textbox', { name: /Title/ }) as HTMLInputElement
  fireEvent.change(input, { target: { value: 'My task' } })
  expect(input.value).toBe('My task')
  expect(inputRef.current).toBe(input)
  expect(input.required).toBe(true)
  expect(input.getAttribute('aria-invalid')).toBe('true')
  expect(input.getAttribute('aria-describedby')?.split(' ').map(id => document.getElementById(id)?.textContent)).toEqual(['Extra context', 'Enter a title'])
})

it('keeps empty and zero-valued native options distinct', () => {
  function Field() {
    const [value, setValue] = useState('')
    return <Select label="Priority" value={value} onChange={event => setValue(event.target.value)}><option value="">Choose</option><SelectItem id="0" label="Zero" /></Select>
  }
  render(<Field />)
  const select = screen.getByRole('combobox', { name: 'Priority' }) as HTMLSelectElement
  expect(select.value).toBe('')
  fireEvent.change(select, { target: { value: '0' } })
  expect(select.value).toBe('0')
  fireEvent.change(select, { target: { value: '' } })
  expect(select.value).toBe('')
})

it('gives wide role tables a named keyboard scroll target',()=>{
 render(<Table aria-label="User directory"><Table.Header><Table.Head>Name</Table.Head></Table.Header><Table.Body><Table.Row><Table.Cell>Student</Table.Cell></Table.Row></Table.Body></Table>);
 const area=screen.getByRole('region',{name:'User directory scroll area'});
 expect(area.tabIndex).toBe(0);area.focus();expect(document.activeElement).toBe(area);
})
