# dfi

DFI is an interactive terminal interface for configuring and running the
[Vahtera dotfiles installer](https://github.com/Vahtera/dotfiles).

It downloads a fresh copy of the dotfiles repository, lets you choose which
settings and applications to install, asks for confirmation, and then runs the
existing `setup.sh --auto-yes` installer. DFI does not modify the dotfiles
repository on your machine or require Bun or a permanent DFI installation.

![dfi default window](https://github.com/Vahtera/dfi/blob/main/dfi.png?raw=true)

## Install

Download and run the setup script directly:

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/Vahtera/dfi/main/setup.sh)"
```

The script requires `git` and `curl`. It downloads the latest DFI release,
clones the dotfiles repository into a temporary directory, launches the TUI,
and cleans up temporary files when you exit.
