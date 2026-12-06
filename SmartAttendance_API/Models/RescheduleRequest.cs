using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("RescheduleRequest")]
    public class RescheduleRequest
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int reschedule_id { get; set; }

        public int? tid { get; set; }

        public int? sec_id { get; set; }

        [StringLength(100)]
        public string subject { get; set; }

        [Column(TypeName = "date")]
        public DateTime? original_date { get; set; }

        [Column(TypeName = "date")]
        public DateTime? rescheduled_date { get; set; }

        [StringLength(50)]
        public string time_slot { get; set; }

        [StringLength(100)]
        public string venue { get; set; }

        [StringLength(500)]
        public string reason { get; set; }

        [StringLength(50)]
        public string status { get; set; }

        public DateTime? created_at { get; set; }

        [StringLength(500)]
        public string admin_note { get; set; }

        [StringLength(50)]
        public string slot_type { get; set; }
    }
}

