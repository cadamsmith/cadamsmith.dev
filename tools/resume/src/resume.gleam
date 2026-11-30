//// Resume generator CLI.
////
//// Reads the site's content collections + profile.yaml, shapes them into a
//// flat JSON model, and renders `public/resume.pdf` via a Typst template.
////
////     gleam run -- generate   # render the PDF and write resume.lock
////     gleam run -- check      # fail if the PDF is out of date (used in CI)
////
//// Run from the `tools/resume` directory. `generate` requires the `typst`
//// binary on PATH; `check` doesn't, so CI can run it without fonts.

import argv
import gleam/bit_array
import gleam/crypto
import gleam/io
import gleam/list
import gleam/result
import gleam/string
import resume/content
import resume/model
import shellout
import simplifile

// Paths are relative to the `tools/resume` working directory.
const content_dir = "../../src/content"

const profile_path = "profile.yaml"

const build_dir = "build"

const data_path = "build/data.json"

const template_path = "templates/resume.typ"

const output_path = "../../public/resume.pdf"

// Committed stamp tying the PDF to the inputs it was rendered from.
const lock_path = "resume.lock"

pub fn main() {
  case argv.load().arguments {
    ["generate"] -> report(generate(), "✓ wrote " <> output_path)
    ["check"] -> report(check(), "✓ " <> output_path <> " is up to date")
    _ -> {
      io.println("usage: gleam run -- generate | check")
      io.println(
        "  generate: render " <> output_path <> " from the content collections",
      )
      io.println("  check:    fail if " <> output_path <> " is out of date")
    }
  }
}

fn report(outcome: Result(Nil, String), success: String) -> Nil {
  case outcome {
    Ok(_) -> io.println(success)
    Error(msg) -> {
      io.println_error("✗ " <> msg)
      halt(1)
    }
  }
}

fn generate() -> Result(Nil, String) {
  use data <- result.try(build_data())
  use _ <- result.try(ensure_dir(build_dir))
  use _ <- result.try(write_file(data_path, data))
  use _ <- result.try(compile_pdf())
  use stamp <- result.try(current_stamp(data))
  write_file(lock_path, stamp)
}

// Rebuild the data model and compare it, the template and the committed PDF
// against resume.lock. Font-independent, so it runs on any OS.
fn check() -> Result(Nil, String) {
  use data <- result.try(build_data())
  use expected <- result.try(current_stamp(data))
  case simplifile.read(lock_path) {
    Ok(actual) if actual == expected -> Ok(Nil)
    _ ->
      Error(
        "resume.pdf is out of date with its content (or resume.lock is missing).\n"
        <> "  Run `npm run resume` locally and commit public/resume.pdf and "
        <> "tools/resume/resume.lock.",
      )
  }
}

// `inputs` hashes the rendered data plus the template; `pdf` hashes the
// committed PDF, so the two can't be committed out of step.
fn current_stamp(data: String) -> Result(String, String) {
  use template <- result.try(read_bits(template_path))
  use pdf <- result.try(read_bits(output_path))
  let inputs = bit_array.concat([bit_array.from_string(data), template])
  Ok(
    "# Written by `npm run resume`; verified in CI by `npm run resume:check`.\n"
    <> "inputs "
    <> sha256(inputs)
    <> "\npdf "
    <> sha256(pdf)
    <> "\n",
  )
}

fn sha256(bits: BitArray) -> String {
  crypto.hash(crypto.Sha256, bits)
  |> bit_array.base16_encode
  |> string.lowercase
}

fn read_bits(path: String) -> Result(BitArray, String) {
  simplifile.read_bits(path)
  |> result.replace_error("could not read file: " <> path)
}

fn build_data() -> Result(String, String) {
  use profile <- result.try(content.read_profile(profile_path))
  use timeline <- result.try(content.read_timeline(content_dir))
  use skills <- result.try(content.read_skills(content_dir))
  use projects <- result.try(content.read_projects(content_dir))

  let #(work, education) = list.partition(timeline, fn(e) { e.group == "Work" })

  Ok(model.to_json_string(profile, work, education, skills, projects))
}

fn compile_pdf() -> Result(Nil, String) {
  // `--root .` makes the tools/resume dir the Typst project root so the
  // template can load the git-ignored build/data.json.
  case
    shellout.command(
      run: "typst",
      with: ["compile", "--root", ".", template_path, output_path],
      in: ".",
      opt: [],
    )
  {
    Ok(_) -> Ok(Nil)
    Error(#(_code, message)) -> Error("typst failed:\n" <> message)
  }
}

fn ensure_dir(path: String) -> Result(Nil, String) {
  case simplifile.create_directory_all(path) {
    Ok(_) -> Ok(Nil)
    Error(_) -> Error("could not create directory: " <> path)
  }
}

fn write_file(path: String, contents: String) -> Result(Nil, String) {
  case simplifile.write(to: path, contents: contents) {
    Ok(_) -> Ok(Nil)
    Error(_) -> Error("could not write file: " <> path)
  }
}

@external(erlang, "erlang", "halt")
fn halt(code: Int) -> Nil
