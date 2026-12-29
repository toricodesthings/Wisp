use crate::sensors::{FILES_MISSING, OK, PAWNIO_FAILED, SERVICE_FAILED};

#[cfg(windows)]
pub mod client;

/// The person declined the Windows prompt (ERROR_CANCELLED).
pub const DECLINED: i32 = 1223;
pub const DECLINED_REPLY: &str = "declined";

pub fn outcome(code: i32) -> Result<(), &'static str> {
    match code {
        OK => Ok(()),
        DECLINED => Err(DECLINED_REPLY),
        PAWNIO_FAILED => Err("PawnIO didn't install"),
        SERVICE_FAILED => Err("The sensor service didn't start"),
        FILES_MISSING => Err("Wisp's sensor files are missing; reinstall Wisp"),
        _ => Err("Windows stopped the install"),
    }
}
